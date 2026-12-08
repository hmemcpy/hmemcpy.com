+++
title = "Don't lie to your compiler"
date = 2023-09-19T09:39:00Z
+++

Someone asked me this on Twitter:

> Please give definition of invalid program. Maybe I'll be fine writing invalid programs 😂

If you accept the premise that

```scala
val x: String = 42
```

is invalid, and so is

```scala
val t: Boolean = FileNotFound
```

then the next step is to only allow values (terms) that you can prove to the compiler. ([The Daily WTF](https://thedailywtf.com/articles/comments/Classic-WTF-What-Is-Truth))

<!-- more -->

Imagine a type:

```scala
enum PaymentMethod {
  case Cash(amount: BigDecimal, currency: String)
  case CreditCard(number: String, expiration: String, cvv: String)
  case PayPal(email: String, token: String)
}
```

Your payment can only ever be one of those 3 things. Using exhaustive pattern matching you prove you've handled them all.

If you ever need to add another `PaymentMethod`, say

```scala
case BankTransfer(iban: String)
```

your code should not compile until you've handled this new case. (In Scala you'll want fatal warnings for this.) And cash without an amount? There's no way to write it down.

This is what I mean by "prove". If we consider types as "sets of values", then it's possible to name them. Set `Boolean` has 2 inhabitants (terms): `true` and `false`. Saying

```scala
val x: String = ...
```

reads as: there exists a value `x` in the set of Strings. Your job as a programmer is to prove this proposition by providing it a value from this set (a string).

Unfortunately, due to the existence of bottom values (and Turing completeness in general) it's almost always possible to lie: nulls, exceptions, casts, infinite recursion can allow you to "satisfy" the proposition.

Don't lie to your compiler.

*[Original thread, September 19, 2023](https://x.com/hmemcpy/status/1704067557009903977).*
