+++
title = "Your C# is already functional, but only if you let it"
date = 2020-03-06T00:00:27Z
aliases = ["/2020/03/your-csharp-is-already-functional/"]
+++
A few days ago I [tweeted](https://twitter.com/hmemcpy/status/1235287026364276737) a tiny C# [FizzBuzz](https://en.wikipedia.org/wiki/Fizz_buzz) snippet using some of the [new features in C# 8.0](https://docs.microsoft.com/en-us/dotnet/csharp/whats-new/csharp-8). The tweet "went viral", as the kids say. Quite a few people liked how clean and *functional* it looked, while others immediately asked why I wasn't just writing it in F# in the first place.

<blockquote class="twitter-tweet"><p lang="en" dir="ltr">First time writing C# in 4 years :P <a href="https://t.co/m7kM9j9skN">pic.twitter.com/m7kM9j9skN</a></p>&mdash; Igal Tabachnik (@hmemcpy) <a href="https://twitter.com/hmemcpy/status/1235287026364276737?ref_src=twsrc%5Etfw">March 4, 2020</a></blockquote> <script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>

<!-- more -->

It had been over 4 years since I last wrote C#, and spending that time in functional programming clearly rewired my muscle memory. To me, the snippet looked completely natural - yet plenty of C# developers told me it didn't *feel* like C# at all. *"It looks too functional."*

## You keep using that word...

Depending on who you ask, *functional* means anything from "uses lambdas" to "I need a PhD in category theory". Rather than debating definitions, I want to look at *why* this tiny FizzBuzz snippet feels functional - because the answer is probably not the part you think.

Here is the snippet unpacked (with a couple of small tweaks from the screenshot):

```csharp
public static void Main(string[] args)
{
    string FizzBuzz(int x) =>                // Local function, defined as an expression-bodied method
        (x % 3 == 0, x % 5 == 0) switch {    // Tuple definition  
            (true, true) => "FizzBuzz",      // Pattern-matching on the tuple values
            (true, _)    => "Fizz",          // Discard (_) is used to omit
            (_, true)    => "Buzz",          // the values we don't care about
            _            => x.ToString()     
        };
    
    Enumerable.Range(1, 100)                 // Make a range of numbers from 1 to 100
        .Select(FizzBuzz).ToList()           // Map each number to a corresponding FizzBuzz value
        .ForEach(Console.WriteLine);         // Print the result to the console  
}
```

The syntax is undeniably slick - pairing both divisibility checks into a tuple and matching on them in one `switch` expression reads cleanly (and yes, `.ToList().ForEach` is not exactly idiomatic C# - a plain `foreach` over `Select(FizzBuzz)` works just as well).

Here's the catch: **none** of those "functional" features - not tuples, not pattern matching, not expression-bodied methods, not LINQ - are what actually make this snippet *functional*. What makes it functional is that, right up until the final call to `Console.WriteLine`, every piece of this program is an ***expression***.

## Statements vs. expressions

Simply put, an *expression* is a question that always has an answer - it evaluates to a value you can pass around, compose, or test. A *statement*, on the other hand, performs an action and gives you back nothing (`void`).

To see why that distinction matters, look at the C# FizzBuzz most of us would write on autopilot:

```csharp
public static void Main(string[] args)
{
    foreach (int x in Enumerable.Range(1, 100)) {
        FizzBuzz(x);
    }
}

public static void FizzBuzz(int x)
{
    if (x % 3 == 0 && x % 5 == 0)
        Console.WriteLine("FizzBuzz");
    else if (x % 3 == 0)
        Console.WriteLine("Fizz");
    else if (x % 5 == 0)
        Console.WriteLine("Buzz");
    else
        Console.WriteLine(x);
}
```

Nobody would argue this doesn't look like idiomatic C#. Yet even in a toy problem like FizzBuzz, that `void` return type quietly introduces a handful of classic OOP design headaches.

First, `FizzBuzz` mixes two completely different jobs: computing the answer and printing it to the console (Single Responsibility). Because it calls `Console.WriteLine` directly, it's tightly coupled to standard output (Dependency Inversion). And because it returns `void`, you can't reuse or test it in isolation without wrapping `Console` behind an `IOutputWriter` interface and injecting it. Nobody would actually wire up a DI container for FizzBuzz - taken to its logical extreme, that's how you end up with [Enterprise FizzBuzz](https://github.com/EnterpriseQualityCoding/FizzBuzzEnterpriseEdition) - yet in real codebases we build entire castles of interfaces, mocks, and DI frameworks to work around this exact pattern.

Watch what happens when we make one tiny change - no C# 8 syntax, no tuples, no pattern matching - and simply *return a value*:

```csharp
public static string FizzBuzz(int x)
{
    if (x % 3 == 0 && x % 5 == 0)
        return "FizzBuzz";
    else if (x % 3 == 0)
        return "Fizz";
    else if (x % 5 == 0)
        return "Buzz";
    else
        return x.ToString();
}
```

It barely looks like a refactor, yet every one of those design problems just vanished:

1. Calling `FizzBuzz(x)` is now an *expression* - given a number, it evaluates to a string instead of `void`.
2. It has no side-effects, making it a *pure function*.
3. You can test and reuse it directly - no interfaces, no mocks, no DI container.
4. The caller decides what to do with the result (print it, log it, send it over HTTP) - that's no longer `FizzBuzz`'s problem.

That single shift is the *essence* of functional programming: building your logic out of standalone expressions that compute values and hand them back to their callers, pushing all the messy I/O out to the very edge of the application (sometimes called "the end of the world"). OOP developers already have names for this exact idea - "Onion Architecture" or "Ports and Adapters": a pure core of business logic wrapped in a thin imperative shell that talks to the outside world.

<img src="onion.png" width="400" style="display: block; margin: 0 auto;" />

## Your C# is already functional (if you let it)

The reason my tweet looked "too functional" wasn't because C# lacks functional features. Over the years, C# has steadily adopted expression-oriented tools - LINQ, expression-bodied members, tuples, `switch` expressions, pattern matching - and the C# team actively encourages them. In his NDC London talk, Bill Wagner makes a great case for dropping old imperative habits and leaning into this style:

{{ youtube(id="aUbXGs7YTGo") }}

The real obstacle isn't the language; it's muscle memory. C#, Java, and Python all *allow* expression-oriented code, yet they still make the imperative, `void`-returning, side-effect-heavy style the path of least resistance. You can write functional C# today, but it takes constant discipline to swim upstream against your own habits.

If you want expression-oriented thinking to stop feeling like a clever trick and start feeling like default, spend some time in a language like F# or Haskell where it's the only way to work. Even if you come right back to C# afterward, you won't write `void` methods the same way again.
