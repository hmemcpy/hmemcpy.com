+++
title = "Your C# is already functional, but only if you let it"
date = 2020-03-06T00:00:27Z
aliases = ["/2020/03/your-csharp-is-already-functional/"]
+++
A few days ago I [tweeted](https://twitter.com/hmemcpy/status/1235287026364276737) a C# code snippet showing a [FizzBuzz](https://en.wikipedia.org/wiki/Fizz_buzz) implementation using some of the [new features in C# 8.0](https://docs.microsoft.com/en-us/dotnet/csharp/whats-new/csharp-8). The tweet "went viral", as the kids say, with several people admiring the terse and *functional* feel of it, while others asked why I wasn't just writing it in F# in the first place.

<blockquote class="twitter-tweet"><p lang="en" dir="ltr">First time writing C# in 4 years :P <a href="https://t.co/m7kM9j9skN">pic.twitter.com/m7kM9j9skN</a></p>&mdash; Igal Tabachnik (@hmemcpy) <a href="https://twitter.com/hmemcpy/status/1235287026364276737?ref_src=twsrc%5Etfw">March 4, 2020</a></blockquote> <script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>

<!-- more -->

It has been over 4 years since I last wrote C#, and spending that time in functional programming clearly changed how I write code. The snippet looked neat and natural to me, yet several people pointed out that it doesn't *feel* like C# - *"It looks too functional."*

## You keep using that word...

Depending on who you ask, the word *functional* means different things to different people. Rather than debating semantics, I'd like to explain *why* this tiny FizzBuzz snippet *feels* functional.

First, let's unpack the snippet (with a few tweaks to the image above):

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

The neat part here is using a tuple (a pair) to capture the result of both checks together (`x % 3 == 0` and `x % 5 == 0`), then pattern-matching to deconstruct both values at once. If none of the specific cases match, the discard (`_`) arm catches everything else and returns the number as a string.

Yet none of the "functional" syntax features in this snippet (not tuples, not pattern matching, not LINQ) are what actually make it *functional*. What makes it functional is that, except for the final call to `Console.WriteLine`, every piece of this program is an ***expression***.

## Expression-oriented programming

Simply put, an *expression* is a question that always has an answer. In programming terms, an expression is a combination of constants, variables, operators, and functions that evaluates to a value. To see the difference with *statements*, look at a more typical C# solution to FizzBuzz:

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

Obviously this snippet could be trimmed to remove some duplication, and nobody would argue it doesn't look like C#. Still, even in a program as trivial as FizzBuzz, a closer look at `FizzBuzz` reveals a few real design problems.

First, it violates the Single Responsibility Principle: it mixes the "business logic" of computing the FizzBuzz output with the act of printing it to the console. As a consequence, it tightly couples itself to `Console` (violating Dependency Inversion). And because of that, we can't reuse or test it in isolation without introducing indirections. Nobody would add DI containers to FizzBuzz, of course - taken to the extreme, that's how you end up with [Enterprise FizzBuzz](https://github.com/EnterpriseQualityCoding/FizzBuzzEnterpriseEdition).

All of those problems disappear the moment we separate computing a FizzBuzz value from printing it. Even without any fancy C# 8 syntax, simply *returning a value to the caller* frees the function from deciding what happens next:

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

It barely looks like a change at all, yet a few important things just happened:

1. `FizzBuzz` is now an *expression* - given a numeric input, it produces a string output.
2. It has no other responsibilities or side-effects, making it a *pure function*.
3. It can be tested and reused on its own, with no mocks, dependencies, or setup.
4. The caller is free to do whatever it wants with the result - printing it is no longer `FizzBuzz`'s job.

And right here is the *essence* of functional programming: building programs out of standalone expressions that compute values and hand them back to their callers. Only at the very edge - the entry point (sometimes called "the end of the world") - are those values collected and used to interact with the outside world. In object-oriented circles, this shows up as "Onion Architecture" or "Ports and Adapters": a pure core of business logic wrapped in an imperative outer shell that handles I/O.

<img src="onion.png" width="400" style="display: block; margin: 0 auto;" />

## C# (and Java and Python and ...) can be functional

Using expressions instead of statements is at the core of almost every mainstream language today. Over the years, C# has steadily added features that make expression-oriented code natural: LINQ, expression-bodied methods, tuples, pattern matching, and more. People call these features "functional" because they are - in languages like F#, data flows from the inside out like this *all the time*, and languages like Haskell make it nearly impossible to write anything other than expressions.

In fact, the C# team actively encourages this style now. In his talk at NDC London, Bill Wagner makes the case for dropping old imperative habits and embracing these techniques:

{{ youtube(id="aUbXGs7YTGo") }}

C# (along with Java, Python, and most imperative languages) *can* be written functionally - you just have to fight muscle memory, because those languages still make the imperative style the path of least resistance. If you want expression-oriented programming to stop feeling like a clever trick and start feeling like default, try spending some time in a language where it's the only way to work. You'll bring the habit right back to C# with you.
