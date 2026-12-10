+++
title = "Don't lie to your compiler"
date = 2023-09-19T09:39:00Z
+++

Someone on Twitter recently asked me to define what an "invalid program" actually is - adding that maybe they'd be fine writing invalid programs.

Let's start with a simple premise. If you accept that:

```scala
val x: String = 42
```

is invalid, and so is:

```scala
val t: Boolean = FileNotFound
```

(a small nod to the [classic Daily WTF](https://thedailywtf.com/articles/comments/Classic-WTF-What-Is-Truth)), then the next step is a pretty natural one: only allow values that you can actually *prove* to the compiler.

<!-- more -->

## Types as sets, values as proofs

What are values? Let's imagine types as sets, and values elements of those sets. To a programmer, this is completely natural: 

```scala
val x: String = "hello"
```

If we think of types as *sets of values*, we can read this as a logical proposition:

```scala
val x: String =
```

*"there exists a value `x` in the set of `String`s."* Your job as the programmer is to satisfy - to *prove* - that proposition by providing a value (or *term*) from that set. We do that by specifying a (known) value from that set, namely, a valid string that *inhabits* that set. 

Every type defines a set of inhabitants (terms):

- `Boolean` has 2 inhabitants: `true` and `false` (and `FileNotFound` is definitely not one of them).
- `Int`, in most languages, has `{ Int.MinValue, ..., -1, 0, 1, ..., Int.MaxValue }`.
- A function signature like `isEven: Int => Boolean` is a proposition too - it asks for a mapping from every `Int` to a `Boolean`, which can be satisfied for all integers.

So what's invalid about that first line? I said I'd give you a string, and the value I supplied was `42`. That value is not a member of the set of Strings, and therefore it's a compilation error. But more importantly - it's an invalid program that the type checker correctly rejects.

## Moving into your own domain

We can define a set of our own, too. Suppose we accept three ways to pay:

```scala
enum PaymentMethod {
  case Cash(amount: BigDecimal, currency: String)
  case CreditCard(number: String, expiration: String, cvv: String)
  case PayPal(email: String, token: String)
}
```

Every `PaymentMethod` is one of those three cases. You can't construct a `Cash` payment and accidentally forget the `amount`, or end up with a `CreditCard` that somehow carries a `PayPal` token alongside a CVV. There is no defensive `if` check to remember and no unit test to write for *"what if someone chose cash without an amount?"* - that invalid state is simply unrepresentable.

Suppose we want to print the payment method on a receipt:

```scala
def formatPayment(method: PaymentMethod): String = method match {
  case PaymentMethod.Cash(amount, currency) => s"$amount $currency (cash)"
  case PaymentMethod.CreditCard(_, _, _)    => "Credit card"
  case PaymentMethod.PayPal(email, _)       => s"PayPal ($email)"
}
```

Now suppose a few months later you need to add another payment method:

```scala
case BankTransfer(iban: String, amount: BigDecimal, currency: String)
```

The person adding bank transfers doesn't have to know we even print receipts. The next time they compile, Scala points them to `formatPayment` and tells them which case they missed. With fatal warnings enabled, that stops the build. Had we written `case _ => "Other"`, the match would still be exhaustive, and every bank transfer would quietly print as "Other".

## Shrinking the space of wrong programs

Contrast this with a dynamically typed language like JavaScript, where (without TypeScript) every value effectively lives in the set `Any` - a set with an infinite number of inhabitants. To paraphrase my friend Julien Truffaut (whose talk [*Types vs Tests*](/talks-i-liked/) is well worth watching), there is no amount of unit tests you could ever write to exhaustively satisfy a function of type `Any => Any`.

That doesn't mean types replace tests. You can still write:

```scala
def isEven(n: Int): Boolean = true
```

and the compiler will happily accept it, because `true` is a valid `Boolean` - it satisfies the proposition you gave it, even if it's obviously wrong for `3`. The compiler only enforces what you actually encoded in the types. The more precisely your types express the domain, the smaller the set of wrong programs that still compile, and the fewer impossible states you need tests to guard against.

## The loophole: bottom values

There is, however, one catch. Because practical programming languages are Turing-complete and allow *bottom values*, it is almost always possible to cheat the type checker. `null`, exceptions, unsafe casts, and infinite recursion all let you technically "satisfy" almost any proposition without ever producing a real value from the set:

```scala
val x: String = null
val y: String = throw new RuntimeException("no string today")
def z: String = z // infinite recursion
```

All three of these typecheck in Scala. You promised the compiler a `String`, and handed it something that will blow up (or hang) at runtime instead, right where the compiler can no longer help you.

Type safety works as long as you hold up your end of the deal. Every `null`, unsafe cast, or catch-all wildcard is you telling the compiler to look the other way.

Don't lie to your compiler.

*Adapted from [a Twitter thread from September 19, 2023](https://x.com/hmemcpy/status/1704067557009903977).*
