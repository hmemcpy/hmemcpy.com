+++
title = "From .NET to Scala and beyond: a journey to Functional Programming"
date = 2017-05-17T11:24:13Z
aliases = ["/2017/05/from-net-to-scala-and-beyond-a-journey-to-functional-programming/"]
+++
*Original title was "Monads solve a problem you might not have, but it's a nice problem to have", which is an homage to a [great post](https://web.archive.org/web/20241011014312/https://kozmic.net/2012/10/23/ioc-container-solves-a-problem-you-might-not-have-but-its-a-nice-problem-to-have/) by [Krzysztof Koźmic](https://twitter.com/kkozmic) about IoC containers.*

I can't think of another 5-letter word that strikes fear in the hearts of so many developers coming from an object-oriented/imperative language to a functional one. So much so that this and other M-words are outright [banned](https://fsharpforfunandprofit.com/about/#banned) on some resources.

Most "monad tutorials" suffer from what [Max Kreminski](https://twitter.com/maxkreminski) calls a *problem-solution ordering issue* in his fantastic post on [intellectual need](https://mkremins.github.io/blog/doors-headaches-intellectual-need/): they hand you monads as a solution before you've ever felt the problem.

<!-- more -->

I ran straight into this myself. Shortly after moving from .NET to Scala at Wix, I was reading up on how to do dependency injection in Scala (because of course we all know we need to inject our dependencies). I found something called the Cake Pattern - great name! - and mentioned it to a friend who had been doing functional programming for years. His response: "Don't use the Cake Pattern, look at Free Monads instead," followed by a link to the Cats documentation: *"A free monad is a construction which allows you to build a monad for any functor."*

My immediate reaction was: *huh?* I was vaguely familiar with monads, had no idea what a functor was, and couldn't see what any of this had to do with dependency injection.

It took me a long time - reading, re-reading, and re-watching the same talks on YouTube over and over - until one day I had my own epiphany and finally "understood monads". Right on schedule, just as Douglas Crockford [predicted](http://lambda-the-ultimate.org/node/4670), I immediately lost my ability to explain them to others. Yet something clicked retroactively: those previously literally-Greek definitions suddenly made sense, because I finally had an intuition for the problem they were solving.

With great power comes great responsibility of NOT writing yet another monad tutorial. Instead, I'll try to recreate the *intellectual need* for the problem that has monads as its solution.

## Unlearning to walk

The hardest part of learning something radically different is trying to map it onto what you already know, and failing miserably.

About a year ago (at the time of writing), I decided to take a break from .NET and explore what else was out there. I landed a job at Wix.com, which I knew to be a (mostly) Scala company on the backend. As a first step, I needed to learn Scala. Pretty quickly it became apparent that there are two camps of Scala: those who use it as a "better Java" - concise syntax with nice support for functional features - and those who treat it as a kind of Haskell on the JVM.

For most people coming from imperative/object-oriented languages, the mere mention of Haskell usually results in hitting the back button in their browser. Haskell gets associated with academics and university courses. Until very recently, I was proudly in the group that dismissed Haskell as irrelevant - I could not imagine it being useful for solving Real Life™ problems, like building a Visual Studio plugin or even a typical CRUD app.

Little did I know that a simple Hello World app in Haskell would change my views forever.

### Functional inception

I was watching a talk by [Rúnar Bjarnason](https://twitter.com/runarorama), one of the authors of [Functional Programming in Scala](https://www.manning.com/books/functional-programming-in-scala) (AKA the "Red Book"), titled [Purely Functional I/O](https://www.infoq.com/presentations/io-functional-side-effects), which I highly recommend watching (at least the first half, even if you don't use Scala). He outlines the principles of functional programming, and why we can't really do "pure" FP in most programming languages. The problem lies with the fact that any function can perform I/O - or "have side-effects" - causing us to lose most of the benefits of functional programming.

Those benefits, outlined in [this post](http://degoes.net/articles/easy-monads) by John A De Goes, come down to just 3 properties that functions must exhibit:

1. **Totality**. A function must yield a value for every possible input.
2. **Determinism**. A function must yield the same value for the same input.
3. **Purity**. A function's only effect must be the computation of its return value, *and nothing else*.

These properties give you predictability, local reasoning, easy composition, and straightforward tests without mocks. And all three are broken by "side-effects" - things like reading a file, talking to a database, starting threads, or throwing exceptions. More precisely, side-effects violate [referential transparency](https://en.wikipedia.org/wiki/Referential_transparency) (RT), where any expression in a program can be safely replaced with its evaluated result without changing the program's behavior. A function is "pure" if it is RT for all RT arguments, which means a side-effect is simply *anything* that violates RT.

Here's the catch: side-effects are infectious, like a GPL license. Most of our everyday business logic is already pretty functional - passing immutable data around - until we inject a database connection or HTTP client down into the lowest layers. The moment one function deep inside your codebase performs an impure side-effect, everything calling it becomes impure too. You lose determinism and local reasoning, and suddenly the only way to verify your code is to spin up mocks and inspect state after the fact.

Side-effects themselves aren't evil - obviously we need to talk to databases and the network! What we really want is to turn accidental, hidden *side-effects* into explicit *effects* kept at the boundary of our program.

In a world of pure functions that always return a value, there is no such thing as `void`. Given these "restrictions", how can we possibly do anything useful in a purely functional language?

### Hello, (functional) World

Here's when my worldview flipped on its head. In practically any programming language in the world you can write a program that says hello. It will typically look like this in C#:

```csharp
Console.WriteLine("What is your name?");
Console.WriteLine("Hello " + Console.ReadLine());
```

or like this in Scala:

```scala
println("What is your name?")
println("Hello " + readLine)
```

When this program is compiled and run, it prints the first line to the screen, waits until we type something and press enter, concatenates our input with `"Hello "`, and prints the combined string. This is universally true in almost any programming language out there.

If we try to write the same program in Haskell:

```haskell
putStrLn "What is your name?"
putStrLn ("Hello, " ++ getLine)
```

it will not even compile, giving us the following error:

> Couldn't match expected type `String` with actual type `IO String`  
> In the second argument of `(++)`, namely `getLine`

The error tells us that the value returned from `getLine` is not a `String`, but rather something called `IO String`. What `IO` is doesn't matter right now - the point is that they are incompatible types. `IO` serves as a wrapper, a context around some string value.

The most obvious and immediate question is - fine, I have an `IO String`, how do I get the `String` out? The answer is: you *can't*. There is no way to get the string out of `IO` using normal means. The only way to use the value is to **bind** it to another function (using a funny-looking Haskell operator `>>=`, pronounced `bind`). Here is what the "fixed" program looks like:

```haskell
main :: IO ()
main = putStrLn "What is your name?" >> 
       getLine >>= \n -> putStrLn ("Hello, " ++ n)
```

Which *binds* the result of `getLine` to the input parameter `n` of a lambda expression, which passes it to `putStrLn`. (Lambdas in Haskell are defined with a `\`, which makes it look like the symbol `λ`.)

Another way of writing this program is with **do-notation**, which makes it look more imperative:

```haskell
main :: IO () 
main = do 
  putStrLn "What is your name?" 
  name <- getLine 
  putStrLn ("Hello, " ++ name)
```

The `name <- getLine` expression is the equivalent of `from name in getLine` in a C# LINQ query.

### Enter the Monad

It should be no surprise at this point to discover that `IO` is a **monad** - [everything in Haskell is a monad](https://twitter.com/nixcraft/status/739383796626128896). I still haven't defined what a monad is, and for now, I'm not going to. Instead, look at what this construct actually *does*.

Haskell is a **purely functional**, lazily evaluated language. By definition, all of its functions must be pure. That may sound limiting - we can't just do a `File.Open` in the middle of a Haskell function - yet it gives us a remarkable consequence: since all functions in Haskell are pure and referentially transparent, every Haskell program is a *single referentially transparent expression*. A program in Haskell represents an exact *description* of what it is going to do. It's pure data, as far as the developer and the compiler are concerned. Reading a Haskell program tells you **exactly** what will happen when it executes - no hidden *side-effects*, no surprises.

This brings me to the `IO` type. In Haskell, it represents a value that depends on an I/O operation. We don't know (and can't know) what the value will be ahead of time, and that doesn't matter. The *effect* of `IO` is to produce a value that depends on interacting with the outside world, while to the compiler it's just a plain value of type `IO String`. The type itself makes that interaction explicit.

In Haskell, Scala, F#, and others we also have an `Option` type (called `Maybe` in Haskell), whose purpose is to represent a value that may or may not be there. Regardless of whether the value exists, we can still pass it around, transform it, and `bind`/`map` over it. The *effect* of `Option` is optionality.

Both `IO` and `Option` fulfill the same role: representing an underlying value in a specific context. For `IO`, that context is interaction with the outside world. For `Option`, it's optionality. Both are **monads** - a uniform way to explicitly encode effects in the type definition itself, and compose computations inside those contexts without prematurely escaping them.

### Learning to walk again

This finally brings me to the point of this apparent "intro to Haskell" tutorial I accidentally wrote: turning implicit side-effects into explicit monadic context turned out to be useful for all sorts of other concerns too - reading configuration from an environment (the Reader monad, the functional counterpart to "dependency injection"), writing to a log (the Writer monad), threading state (the State monad), and more. Problems that superficially look completely different can be solved with the exact same pattern.

In Haskell, monads solved the problem of controlling effects because there is no other way, so they became first-class citizens in the standard library. In stricter, multi-paradigm languages like F# or Scala, they're optional and can be mixed with "impure" code. Most importantly, monads are just one tool in the toolbox - useful, not the whole point of FP.

## Conclusion

When I began writing this post I had no idea where it would go. I promised I wouldn't try to explain monads, and I feel like I inadvertently did anyway.

Looking back, I finally understand why tutorials alone never made monads click for me in C#. Eric Lippert [made a great attempt](https://ericlippert.com/category/monads/) once - a whopping 13-part series explaining monads in C# (still well worth reading as a history of LINQ, the closest thing to monadic computation C# has). Yet in C#, Java, or Ruby, those problems are usually solved differently: existing [monad libraries](https://github.com/louthy/csharp-monad) feel needlessly complicated where a simple `if` statement or `null` check gets the job done. You end up fighting the type system, verbose annotations, and awkward syntax just to force a "monadic" shape onto a language that isn't asking for it.

It only clicked once I stepped into a world where purity was the rule, and saw what it feels like to invert control completely - describing what your program should do as pure data, and pushing the messy I/O to the very edge.

Learning new things is hard, especially with years of experience behind you, and unlearning old habits is even harder. Yet I haven't felt this excited about learning since teaching myself Pascal as a kid. If you've ever felt like you've had [Enough!](/posts/enough/) of fighting mocks, IoC containers, and the same tangled complexity year after year, it's worth stepping into a completely different paradigm just to see how the other half solves it.

*I also gave a talk based on this post at Wix Engineering, [Journey to Functional Programming](https://www.youtube.com/watch?v=g1EvM4CbUvM), and later wrote a follow-up about what happened once that paradigm actually flipped in [Becoming Foolish](/posts/becoming-foolish/).*

{{ youtube(id="g1EvM4CbUvM") }}
