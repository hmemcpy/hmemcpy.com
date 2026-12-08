+++
title = "Becoming Foolish"
date = 2017-10-20T08:00:39Z
aliases = ["/2017/10/becoming-foolish/"]
+++
The book [*The Pragmatic Programmer: From Journeyman to Master*](https://pragprog.com/book/tpp/the-pragmatic-programmer) by Andy Hunt and Dave Thomas suggests that as developers, we should "learn at least one new language every year." (pg. 14)

When I recently asked a roomful of developers if anyone had learned a new language this year, only a few hands went up. A year ago today, that would have been me in the audience, keeping my hands down.

<!-- more -->

I had been a happy C# developer for over a decade, starting professionally sometime before .NET 2.0 was released. During my career I had the privilege of working in a very specialized field - building tools for other developers, mainly in the form of extensions to Visual Studio itself. My job often required me to understand the code better than the compiler. I regularly had to peek under the hood to see what the compiler, MSIL, JIT, and sometimes native code were doing. All this happened long before tools like [Roslyn](https://github.com/dotnet/roslyn) even existed. I knew implementation details of the runtime that were not documented anywhere. I knew most of the corner cases and language gotchas. Overall, my language, C#, was a very powerful hammer, capable of handling any kind of nail.

This caused me to pretty much ignore any other languages out there - ones that weren't relevant to my day job. Whenever people from the F# camp were boasting about their lack of nulls, pattern matching, or not needing semicolons or braces, I would typically shrug it away. I had spent years learning to use productivity tools like ReSharper and IntelliJ IDEA, to the point where every bit of boilerplate was one keystroke away. I simply didn't care! Having a few nice features was never a good enough reason for me to switch to another programming language - why would I even bother, when the language I'm an expert in could kinda-sorta do that too? Why would a different *syntax* make a difference in how I write software? After all, doesn't it all compile down to the same thing?

Because when you really get down to it, (almost) all programming languages are, essentially, this:

```java
public static void main(String[] args)
{
    ...
}
```

In most programming languages we've ever experienced, the world as we know it *lives and dies* between the opening and closing braces of the `main` function. This function is the entry point to our application. Everything that happens in our program, the universe our program interacts with, happens between those two braces. By its very definition, our program returns an *exit code*, specifying whether it succeeded or not, and everything else happens as a side-effect.

The implication - that all work happens between the two braces of `main` - drives **everything** we know. Every design pattern, every practice, every discipline, every tool, library, and framework was created to manage this model. It exists to help us handle the world between those two braces. We have decades of knowledge in how to do this properly in almost any language.

For me, this was the core, the very foundation on which all software is built! It was the one ultimate truth, regardless of the programming language.

And it was like this, until **Haskell ruined it for me**!

I will not go into details - I inadvertently did that in my [previous post](/posts/from-net-to-scala-and-beyond-a-journey-to-functional-programming/). But while watching a talk on a seemingly unrelated topic, the speaker managed to sneak some Haskell in there! Until that moment, I hadn't really seen any Haskell code before - I'd always dismissed it as irrelevant - and there it was, staring me in the face.

```haskell
main :: IO () -- reads as 'main, having the return type of IO ()'
```

What I saw being explained is that Haskell doesn't actually do any work inside its `main` function. Instead, the program "describes" in a declarative way what is going to happen when your program executes. This "description" is returned to the Haskell runtime, and exactly what was described will happen - with no possible *side-effects* or surprises. It flips the entire idea of execution on its head: the work, the actual execution of effects, is not being done *inside* of `main` - it's done on the *outside*!

Seeing this for the first time, trying to wrap my head around it, created a *bug* inside my head. It conflicted with what I knew - that all languages worked the same, and the difference was merely syntax! Here I was seeing something that worked differently and did not fit my world view. I struggled with it, and it took me a couple more re-watches until one day, it finally clicked!

In one single moment, I suddenly understood the *idea* of Haskell, of why it works the way it does. Everything clicked into place and I finally "understood monads"! To me, it felt like Neo finally coming to terms with the fact that [there is no spoon](https://www.youtube.com/watch?v=uAXtO5dMqEI), and only then is he able to bend it.

I am thankful for [Andrea Magnorsky](https://twitter.com/silverSpoon)'s excellent keynote talk, [Inviting Everyone to the Party](https://www.youtube.com/watch?v=WBu43Tj0zOY), which helped me realize that what I had experienced even has a name: a **paradigm shift**. Coined by [Thomas Kuhn](https://en.wikipedia.org/wiki/Thomas_Kuhn) in his 1962 book [*The Structure of Scientific Revolutions*](https://en.wikipedia.org/wiki/The_Structure_of_Scientific_Revolutions) (since he invented the term, he's allowed to use it without it being a buzzword), it's closely tied to his idea of **incommensurability** - our inability to hold two conflicting models in our heads with the same weight at the same time. One has to win. Like that classic duck-or-rabbit optical illusion, you see one or the other, never both at once.

{{ image(path="duck-rabbit.png", alt="The classic duck-rabbit optical illusion", caption="Rabbit or duck? Fliegende Blätter (1892), public domain.") }}

{% blockquote(author="Thomas Kuhn", source="The Structure of Scientific Revolutions: 50th Anniversary Edition (pg. 78)") %}
The decision to reject one paradigm is always simultaneously the decision to accept another, and the judgment leading to that decision involves the comparison of both paradigms with nature and with each other.
{% end %}

Once you see that, a lot of endless debates in our industry suddenly make sense. Imperative/OOP developers and functional purists can argue forever and talk completely past each other, not because one side is dumb, but because neither is willing to entertain a heresy - to step outside their own model long enough to see the other shape.

And as a side effect (no pun intended), something else happened - I realized just how little I actually knew about software. All my expertise in a narrow field was just the tip of the iceberg, and that realization removed the barrier that had kept me from exploring unfamiliar languages and ideas. Where previously I'd shrug them off as irrelevant, I suddenly wanted to know what I was missing.

In the past year alone I've used Haskell, Clojure, and Rust, and looked into Erlang, Elm, and PureScript. Every single one of them had something to teach me that had nothing to do with syntax:

- **Clojure** (which I tried at a hackathon despite being allergic to dynamic languages) showed me integration tests talking to a real Redis instance and finishing in 0.2 seconds in a REPL, alongside lock-free transactional memory built right into the language.
- **Erlang** blew my mind with lightweight processes, supervision trees, and a "let it crash" philosophy invented for telecoms thirty years ago - ideas our industry is still busy rediscovering today.
- **Elm** showed me what a compiler designed for developer happiness actually looks like: error messages that tell you *how* to fix your mistake, and a package manager that enforces semantic versioning by checking your API for breaking changes before letting you publish.

I'm also working my way through [SICP](https://mitpress.mit.edu/sicp/full-text/book/book.html) (see [modern PDF compilation](https://github.com/sarabander/sicp-pdf)) and learning [Category Theory](https://github.com/hmemcpy/milewski-ctfp-pdf) - all because for the first time in a long time, I am genuinely excited about what other paradigms can *teach* me. Being proud to say "I don't know everything!" is incredibly liberating!

This exact sentiment is echoed in Bret Victor's fantastic and highly entertaining keynote talk, [The Future of Programming](https://vimeo.com/71278954), where he gets on stage pretending to be a software developer in 1973 and speculates about the next 40 years of programming. The last 5 minutes of that talk have some of the best advice I've ever heard, and I wish I had understood it sooner:

{% blockquote(author="Bret Victor", source="The Future of Programming", url="https://vimeo.com/71278954") %}
...you have to say to yourself - "I don't know what I'm doing. We, as a field, don't know what we're doing. We don't know what programming is, we don't know what computing is, we don't even know what a computer is." And once you truly understand that, once you truly believe that - then you're free, and you can think anything.
{% end %}

We are not our programming language. There is no single "best" paradigm - only a huge, diverse set of ideas, many of them invented decades ago, waiting for us to stop dismissing them because their syntax looks strange. You don't learn a new language every year to add another logo to your CV. You do it to stay foolish enough to entertain a heresy and let the next unfamiliar idea break how you think about software.

The next time someone asks a roomful of developers who learned a new language this year, my hand is going straight up.

*I also gave a talk expanding on these ideas at Wix Engineering, [Beyond Syntax: Searching for the perfect language](https://www.youtube.com/watch?v=BG59pDOn5Jk):*

{{ youtube(id="BG59pDOn5Jk") }}
