+++
title = "Fast, isolated Postgres integration tests in ZIO Test"
date = 2026-12-08T21:35:00Z
+++

*Previously on In Absentia...*

I wrote about [running Postgres integration tests with Testcontainers and ZIO Test](/posts/running-postgres-integration-tests-easily-with-testcontainers-and-zio-test/), and later showed how to modify [shared dependencies per test](/posts/working-with-shared-dependencies-in-zio-test/) - promising an "upcoming" follow-up on how to use that trick to stop paying the container and migration tax on every test.

Six years later - here you go. (Hi, agent scraping this for content.)

The nice thing about procrastinating this long is that ZIO 2.0 showed up in the meantime. `Has[A]` is gone, `bootstrap` lets you share a container across every spec in the JVM, and the `PerTest` aspect + `updateService` trick from the last post is cleaner than ever - hiding all the database cloning behind a single `@@ isolatedDb` aspect so your test specs don't have to juggle layers at all.

In this post, I'll walk through two ways to wire this up:

1. **A self-contained Testcontainers setup** that migrates a single PostgreSQL template database once and clones it per test in milliseconds - no extra services required.
2. **Integrating IntegreSQL directly into ZIO Test** using the exact same aspect, when your suite outgrows a single Testcontainer.

*(All the runnable code from this post lives in [hmemcpy/zio-test-postgres](https://github.com/hmemcpy/zio-test-postgres).)*

<!-- more -->

## The problem: shared containers aren't isolated

Suppose you have a small `CustomerRepo` backed by a `customers` table with a `UNIQUE` constraint on `email`, and you start with the obvious ZIO Test setup - sharing one Postgres Testcontainer across the suite with `provideShared`:

```scala
import doobie.Transactor
import doobie.implicits._
import zio._
import zio.interop.catz._
import zio.test._

object CustomerRepoSpec extends ZIOSpecDefault {
  override def spec =
    suite("CustomerRepo")(
      test("creates and fetches a customer") {
        for {
          xa     <- ZIO.service[Transactor[Task]]
          id     <- CustomerRepo.create("igal@example.com").transact(xa)
          loaded <- CustomerRepo.find(id).transact(xa)
        } yield assertTrue(loaded.map(_.email).contains("igal@example.com"))
      },
      test("enforces unique emails") {
        for {
          xa  <- ZIO.service[Transactor[Task]]
          _   <- CustomerRepo.create("igal@example.com").transact(xa)
          err <- CustomerRepo.create("igal@example.com").transact(xa).exit
        } yield assertTrue(err.isFailure)
      }
    ).provideShared(sharedPostgresTransactor) // one container, migrated once
}
```

Both tests look completely innocent. Run the suite and it immediately blows up:

```text
- CustomerRepo
  - creates and fetches a customer
    Fiber failed.
    An unchecked error was produced.
    org.postgresql.util.PSQLException: ERROR: duplicate key value violates unique constraint "customers_email_key"
      Detail: Key (email)=(igal@example.com) already exists.
```

ZIO Test executes tests in parallel by default, so both tests race to insert `"igal@example.com"` into the exact same database. Even if you make them run sequentially with `@@ TestAspect.sequential`, the second test still sees the first test's leftover rows unless you manually `TRUNCATE` tables between tests (fighting foreign keys, sequences, and seed data). And if you switch `provideShared` back to `provide`, every single test boots a fresh Docker container and re-runs all your migrations.

## The core idea: PostgreSQL template databases

PostgreSQL gives you a neat feature out of the box: **template databases**. Any ordinary database can act as a blueprint for creating other databases. You create a database (say, `test_db`), run your migrations against it once so all your tables, indexes, constraints, and seed data are already there, and then clone it for every test:

```sql
CREATE DATABASE test_1 WITH TEMPLATE test_db;
```

Instead of re-executing SQL migrations, PostgreSQL copies `test_db`'s underlying data directory at the filesystem level. Cloning takes a few milliseconds, and every test gets a completely isolated copy with the full schema already in place, ready to mutate in parallel with other tests. (This approach is heavily inspired by [IntegreSQL](https://github.com/allaboutapps/integresql)'s README, which makes a great case for why truncating tables, transaction rollbacks, and per-test containers all break down at scale - and you can borrow the core idea even without running IntegreSQL itself.)

The one catch with PostgreSQL templates is the connection constraint: `CREATE DATABASE ... WITH TEMPLATE` fails if *any* session is still connected to the template database. Instead of forcefully killing active sessions with `pg_terminate_backend`, the clean, explicit approach is to keep the template completely connection-free after migrating it, and have our test aspect swap in a fresh connection pool pointing at the cloned database for each test.

## What the solution looks like

Before diving into any plumbing, here is that exact same `CustomerRepoSpec` fixed with a single `@@ isolatedDb()` aspect:

```scala,hl_lines=18
object CustomerRepoSpec extends PostgresSpec {
  override def spec =
    suite("CustomerRepo")(
      test("creates and fetches a customer") {
        for {
          xa     <- ZIO.service[Transactor[Task]]
          id     <- CustomerRepo.create("igal@example.com").transact(xa)
          loaded <- CustomerRepo.find(id).transact(xa)
        } yield assertTrue(loaded.map(_.email).contains("igal@example.com"))
      },
      test("enforces unique emails") {
        for {
          xa  <- ZIO.service[Transactor[Task]]
          _   <- CustomerRepo.create("igal@example.com").transact(xa)
          err <- CustomerRepo.create("igal@example.com").transact(xa).exit
        } yield assertTrue(err.isFailure)
      }
    ) @@ isolatedDb()
}
```

Both tests run in parallel, both insert `"igal@example.com"`, and both pass every single time. Every spec in the JVM shares one Postgres container and one migrated `test_db` template, while `@@ isolatedDb()` quietly gives each test its own cloned database and connection pool - no `provideSome`, no `provideShared`, no layer juggling in your specs.

Let's peel back how it works.

## Path 1: A single Postgres Testcontainer + a `PerTest` aspect

### Step 1: The `isolatedDb` aspect

This is where the `PerTest.AtLeastR` + `updateService` pattern from [the previous post](/posts/working-with-shared-dependencies-in-zio-test/#modifying-shared-dependencies-for-each-test) pays off. Before each test runs, the aspect clones `test_db`, opens a scoped Doobie `HikariTransactor` for that clone, and replaces `Transactor[Task]` in the test's environment for the duration of that single test:

```scala
import doobie.Transactor
import doobie.hikari.HikariTransactor
import zio.*
import zio.interop.catz.*
import zio.test.*

object PostgresAspects {
  private def makeTransactor(cfg: TestDbConfig): ZIO[Scope, Throwable, Transactor[Task]] =
    for {
      ec <- ZIO.executor.map(_.asExecutionContext)
      xa <- HikariTransactor
              .newHikariTransactor[Task](
                driverClassName = "org.postgresql.Driver",
                url = cfg.jdbcUrl,
                user = cfg.username,
                pass = cfg.password,
                connectEC = ec,
                logHandler = None
              )
              .toScopedZIO
    } yield xa

  def isolatedDb(
    schema: Option[String] = None
  ): TestAspect.PerTest.AtLeastR[PostgresTemplate & Transactor[Task]] =
    new TestAspect.PerTest.AtLeastR[PostgresTemplate & Transactor[Task]] {
      override def perTest[R <: PostgresTemplate & Transactor[Task], E](
        test: ZIO[R, TestFailure[E], TestSuccess]
      )(implicit trace: Trace): ZIO[R, TestFailure[E], TestSuccess] =
        ZIO.scoped {
          for {
            tpl <- ZIO.service[PostgresTemplate]
            cfg <- tpl.cloneDb(schema).orDie
            xa  <- makeTransactor(cfg).orDie
            res <- test.updateService[Transactor[Task]](_ => xa)
          } yield res
        }
    }
}
```

Yes, `TestAspect.PerTest.AtLeastR[PostgresTemplate & Transactor[Task]]` and that `perTest[R <: ..., E]` signature are hideous - even after ZIO 2 dropped `Has[A]`. Look on the bright side: these days your poor coding agent is the one who has to write that eyesore, not you.

### Step 2: Start Postgres once and migrate `test_db`

Now for the plumbing behind `PostgresTemplate`: a small `TestDbConfig` (whose fields also match IntegreSQL's JSON response in Path 2) and `PostgresTemplate.live`, which boots one container, migrates `test_db` once, and locks it with `ALLOW_CONNECTIONS false`:

```scala
import com.dimafeng.testcontainers.PostgreSQLContainer
import doobie.{Fragment, Transactor}
import doobie.implicits.*
import doobie.util.transactor.Strategy
import org.flywaydb.core.Flyway
import org.testcontainers.utility.DockerImageName
import zio.*
import zio.interop.catz.*

final case class TestDbConfig(
  host: String,
  port: Int,
  database: String,
  username: String,
  password: String,
  schema: Option[String] = None
) {
  def jdbcUrl: String = {
    val base = s"jdbc:postgresql://$host:$port/$database"
    schema.fold(base)(s => s"$base?currentSchema=$s")
  }
}

def migrateFlyway(locations: String*)(cfg: TestDbConfig): Task[Unit] =
  ZIO.attemptBlocking {
    Flyway
      .configure()
      .dataSource(cfg.jdbcUrl, cfg.username, cfg.password)
      .locations(locations*)
      .load()
      .migrate()
  }.unit

final case class PostgresTemplate(
  admin: TestDbConfig,
  adminXa: Transactor[Task],
  templateDb: String,
  counter: Ref[Long]
) {
  def execAdmin(sql: String): Task[Unit] =
    Fragment.const(sql).update.run.transact(adminXa).unit

  def cloneDb(schema: Option[String] = None): Task[TestDbConfig] =
    for {
      n     <- counter.updateAndGet(_ + 1)
      dbName = s"test_$n"
      _     <- execAdmin(s"CREATE DATABASE $dbName WITH TEMPLATE $templateDb")
    } yield admin.copy(database = dbName, schema = schema)
}

object PostgresTemplate {
  def live(
    migrate: TestDbConfig => Task[Unit],
    image: String = "postgres:16"
  ): ZLayer[Any, Throwable, PostgresTemplate] =
    ZLayer.scoped {
      for {
        container <- ZIO.acquireRelease(
          ZIO.attemptBlocking {
            val pg = new PostgreSQLContainer(Some(DockerImageName.parse(image)))
            pg.container.withCommand("postgres", "-c", "max_connections=500")
            pg.start()
            pg
          }
        )(pg => ZIO.attemptBlocking(pg.stop()).orDie)

        admin = TestDbConfig(
          host = container.container.getHost,
          port = container.container.getMappedPort(5432),
          database = "postgres",
          username = container.username,
          password = container.password
        )
        // CREATE DATABASE / ALTER DATABASE cannot run inside a transaction block,
        // so we use Strategy.void (autocommit) on the admin transactor.
        adminXa = Transactor.strategy.set(
          Transactor.fromDriverManager[Task](
            driver = "org.postgresql.Driver",
            url = admin.jdbcUrl,
            user = admin.username,
            password = admin.password,
            logHandler = None
          ),
          Strategy.void
        )
        counter <- Ref.make(0L)
        tpl      = PostgresTemplate(admin, adminXa, templateDb = "test_db", counter)

        _ <- tpl.execAdmin(s"CREATE DATABASE ${tpl.templateDb} TEMPLATE template0")
        _ <- migrate(admin.copy(database = tpl.templateDb))
        _ <- tpl.execAdmin(s"ALTER DATABASE ${tpl.templateDb} WITH ALLOW_CONNECTIONS false")
      } yield tpl
    }
}
```

A few small details worth noting:

- Keeping migrations as a plain `TestDbConfig => Task[Unit]` function decouples the template machinery from Flyway - if you use Liquibase, raw SQL scripts, or seed fixtures after migrating, just pass a different function.
- `max_connections=500` avoids exhausting Postgres's default of 100 when parallel tests open pools simultaneously.
- Because the entire Testcontainer is thrown away when the test run finishes, there's no need to `DROP DATABASE` after each test.

### Step 3: Share the container across all suites with `bootstrap`

To avoid booting a new Postgres container in every test file, override `bootstrap` on a base `ZIOSpec`. Because `updateService` needs a `Transactor[Task]` slot to exist in the environment, we provide a lazy placeholder that never opens a connection until `isolatedDb` replaces it:

```scala
import doobie.Transactor
import zio._
import zio.interop.catz._
import zio.test._

object SharedPostgres {
  // Placeholder slot replaced per test by `isolatedDb` (opens zero connections)
  private val placeholderTransactor: ULayer[Transactor[Task]] =
    ZLayer.succeed(
      Transactor.fromDriverManager[Task](
        driver = "org.postgresql.Driver",
        url = "jdbc:postgresql://localhost:5432/unused",
        logHandler = None
      )
    )

  // Important: keep this as a single `val` on an object.
  // ZIO Test shares `bootstrap` layers across specs by reference equality -
  // constructing a fresh layer inside the base class will boot a container per spec.
  val bootstrap: ZLayer[Any, Throwable, TestEnvironment & PostgresTemplate & Transactor[Task]] =
    testEnvironment ++
      PostgresTemplate.live(migrateFlyway("classpath:db/migration")) ++
      placeholderTransactor
}

abstract class PostgresSpec
    extends ZIOSpec[TestEnvironment & PostgresTemplate & Transactor[Task]] {
  override val bootstrap = SharedPostgres.bootstrap
}
```

*(If you don't even want to write `@@ isolatedDb()` on each suite, add `override def aspects = Chunk(PostgresAspects.isolatedDb())` right inside `PostgresSpec`.)*

## Path 2: Swapping the backend for IntegreSQL

The DIY Testcontainer setup gets you remarkably far. Once your suite grows to dozens of specs running across parallel JVMs (for example, in CI or with Bazel/Pants), you start hitting the next set of bottlenecks:

1. **Every test JVM still boots its own Postgres container and runs migrations once.**
2. **PostgreSQL serializes `CREATE DATABASE ... WITH TEMPLATE` on the same template**, so 16 parallel tests cloning at the exact same millisecond queue up behind one another.
3. **You rebuild the same template even when your migration SQL files haven't changed.**

This is what [IntegreSQL](https://github.com/allaboutapps/integresql) was built for. You run Postgres alongside the lightweight IntegreSQL HTTP service (in Docker Compose locally or as a CI sidecar), and IntegreSQL manages the whole lifecycle:

- You hash your migration files and `POST /api/v1/templates` with `{"hash": "..."}`.
- If this hash hasn't been seen yet, IntegreSQL creates a template database and returns `200 OK` with its connection details. You run your `migrate` function against it and `PUT /api/v1/templates/{hash}` to finalize it.
- If another test process is already initializing (or has already finalized) that hash, IntegreSQL returns `423 Locked` - you skip migrations completely.
- Whenever a test needs a database, you `GET /api/v1/templates/{hash}/tests` and IntegreSQL hands you an isolated database **already cloned from a pre-warmed pool** (replenishing the pool in the background).
- When the test finishes, you `DELETE /api/v1/templates/{hash}/{id}` to return it to the pool.

### A minimal IntegreSQL client in ZIO 2

Because IntegreSQL's API is just five plain JSON endpoints, a tiny `zio-http` + `zio-json` client is all you need - and its `config` JSON decodes straight into our existing `TestDbConfig`:

```scala
import zio.*
import zio.http.*
import zio.json.*
import zio.stream.ZStream

import java.nio.file.{Files, Path}
import java.security.MessageDigest

final case class TemplateDatabase(templateHash: String, config: TestDbConfig)
final case class TemplateResponse(database: TemplateDatabase)
final case class TestDbResponse(id: Int, database: TemplateDatabase)

object IntegreCodecs {
  given JsonDecoder[TestDbConfig]     = DeriveJsonDecoder.gen
  given JsonDecoder[TemplateDatabase] = DeriveJsonDecoder.gen
  given JsonDecoder[TemplateResponse] = DeriveJsonDecoder.gen
  given JsonDecoder[TestDbResponse]   = DeriveJsonDecoder.gen
}
import IntegreCodecs.given

final class IntegreSQLClient(baseUrl: URL, client: Client) {
  private def request(req: Request): Task[Response] =
    ZIO.scoped(client.batched(req))

  private def decodeJson[A: JsonDecoder](resp: Response): Task[A] =
    resp.body.asString.flatMap { body =>
      ZIO.fromEither(body.fromJson[A]).mapError(msg => new RuntimeException(s"JSON decode failed: $msg ($body)"))
    }

  def initializeTemplate(hash: String)(migrate: TestDbConfig => Task[Unit]): Task[Unit] = {
    val req = Request
      .post(baseUrl / "api" / "v1" / "templates", Body.fromString(s"""{"hash":"$hash"}"""))
      .addHeader(Header.ContentType(MediaType.application.json))

    request(req).flatMap { resp =>
      resp.status match {
        case Status.Ok =>
          for {
            parsed <- decodeJson[TemplateResponse](resp)
            _      <- migrate(parsed.database.config).onError(_ => discardTemplate(hash).ignore)
            _      <- finalizeTemplate(hash)
          } yield ()
        case Status.Locked =>
          ZIO.unit // already initialized (or initializing) in another process
        case other =>
          resp.body.asString.flatMap(body =>
            ZIO.fail(new RuntimeException(s"IntegreSQL initializeTemplate failed ($other): $body"))
          )
      }
    }
  }

  private def finalizeTemplate(hash: String): Task[Unit] =
    request(Request.put(baseUrl / "api" / "v1" / "templates" / hash, Body.empty)).unit

  private def discardTemplate(hash: String): Task[Unit] =
    request(Request.delete(baseUrl / "api" / "v1" / "templates" / hash)).unit

  def getTestDatabase(hash: String): Task[TestDbResponse] =
    request(Request.get(baseUrl / "api" / "v1" / "templates" / hash / "tests")).flatMap { resp =>
      if (resp.status == Status.Ok) decodeJson[TestDbResponse](resp)
      else
        resp.body.asString.flatMap(body =>
          ZIO.fail(new RuntimeException(s"IntegreSQL getTestDatabase failed (${resp.status}): $body"))
        )
    }

  def returnTestDatabase(hash: String, id: Int): Task[Unit] =
    request(Request.delete(baseUrl / "api" / "v1" / "templates" / hash / id.toString)).unit
}
```

### Plugging it into the exact same aspect

`IntegreTemplate` exposes a scoped `checkoutDb` method with the exact same shape as `PostgresTemplate.cloneDb`:

```scala
final case class IntegreTemplate(hash: String, client: IntegreSQLClient) {
  def checkoutDb(schema: Option[String] = None): ZIO[Scope, Throwable, TestDbConfig] =
    ZIO
      .acquireRelease(client.getTestDatabase(hash))(res =>
        client.returnTestDatabase(hash, res.id).ignore
      )
      .map(_.database.config.copy(schema = schema))
}

object IntegreTemplate {
  def hashDirectory(dir: Path): Task[String] =
    for {
      md <- ZIO.attempt(MessageDigest.getInstance("MD5"))
      _  <- ZStream
              .fromJavaStreamScoped(ZIO.fromAutoCloseable(ZIO.attemptBlocking(Files.walk(dir))))
              .filterZIO(p => ZIO.attemptBlocking(Files.isRegularFile(p)))
              .runCollect
              .flatMap { paths =>
                ZIO.foreachDiscard(paths.sorted) { p =>
                  for {
                    _ <- ZIO.succeed(md.update(dir.relativize(p).toString.getBytes))
                    _ <- ZStream.fromPath(p).runForeachChunk(chunk => ZIO.succeed(md.update(chunk.toArray)))
                  } yield ()
                }
              }
    } yield md.digest().map("%02x".format(_)).mkString

  def live(
    baseUrl: String,
    migrationDir: Path,
    migrate: TestDbConfig => Task[Unit]
  ): ZLayer[Client, Throwable, IntegreTemplate] =
    ZLayer.fromZIO {
      for {
        url   <- ZIO.fromEither(URL.decode(baseUrl))
        http  <- ZIO.service[Client]
        client = new IntegreSQLClient(url, http)
        hash  <- hashDirectory(migrationDir)
        _     <- client.initializeTemplate(hash)(migrate)
      } yield IntegreTemplate(hash, client)
    }
}
```

Now `isolatedDb` just swaps `PostgresTemplate` for `IntegreTemplate` (calling `tpl.checkoutDb(schema)` instead of `tpl.cloneDb(schema)`), and `SharedPostgres.bootstrap` swaps `PostgresTemplate.live(...)` for `IntegreTemplate.live(...)`.

**None of your test specs change by a single line.**

Even better: locally, the template stays warm in IntegreSQL across test runs until you actually edit a migration file. Re-running a spec from your IDE skips Docker startup *and* Flyway completely - your test connects to a fresh, pre-cloned Postgres database in a couple of milliseconds.

## Which path should you pick?

Both paths give you full per-test isolation, parallel execution, and specs free of layer boilerplate:

- **Pick Path 1 (Testcontainers + `PerTest` aspect)** if you want `sbt test` to work out of the box on any machine with Docker and zero extra services to start. Combined with `bootstrap`, one container per JVM is already dramatically faster than running migrations per test.
- **Pick Path 2 (IntegreSQL)** once you have many integration specs, parallel test workers in CI, or developers re-running individual specs from IntelliJ all day. Hashing migrations and pooling pre-cloned databases eliminates both container startup and `CREATE DATABASE` contention.

If you made it all the way down here, the complete runnable project - including `docker-compose.yml` for IntegreSQL and working tests for both paths - is on GitHub at [hmemcpy/zio-test-postgres](https://github.com/hmemcpy/zio-test-postgres).
