export const QED_TUTORIALS = [
  {
    id: "01_getting_started.qed",
    badge: "01",
    title: "Getting Started",
    subtitle: "Variables, type inference, strings & doc comments",
    content: `// ============================================================
// 01. Getting Started with QED
// Click "▶ Run" to execute. Hover over any symbol for types & docs.
// ============================================================

import "io";

// \`const\` declares an immutable binding; \`let\` declares a mutable one.
// Types are inferred automatically, or written explicitly with \`: Type\`.
/// Name of the language (hover over \`language\` below to see this doc!).
const language = "QED";
let visits: Int = 1;
visits = visits + 1;

// \`println\` prints a value with a newline; \`print\` omits the newline.
// Using \`+\` with a String converts any value via its \`.toString\` form.
print("Hello from " + language + "! ");
println("Visit #" + visits);

// Strings are immutable and come with familiar inspection & parsing helpers.
let raw = "  42, 3.14, qed-lang  ";
let parts = raw.trim.split(", ");

let whole = parts[0].toInt;
let ratio = parts[1].toDouble;
let title = parts[2].upper;

println("parsed  -> whole = " + whole + ", ratio = " + ratio);
println("title   -> " + title + " (length " + title.length + ")");
println("slice   -> " + title[0:3] + ", contains QED? " + ("QED" in title));
println("replace -> " + title.replace("LANG", "MATH"));

// Logical negation supports both \`!\` and the math symbol \`¬\`.
let ready = !false && ¬(visits < 0);
println("ready   -> " + ready);

// TRY IT:
// 1. Try reassigning \`language = "Other";\` to see QED's compile-time error.
// 2. Type \`title.\` on a new line to browse all String properties & methods.
`,
  },
  {
    id: "02_numbers_and_math.qed",
    badge: "02",
    title: "Numbers & Math",
    subtitle: "Numeric tower, Complex, 2π, ~=/± & math module",
    content: `// ============================================================
// 02. Numbers, Operators & the Math Module
// Numeric tower: Int -> BigInt -> Float -> Double -> Complex
// ============================================================

import "io";
import "math";

// 1. Exact vs. floating-point division, powers, and factorials
println("17 / 5   = " + (17 / 5));      // True division -> Double (3.4)
println("17 div 5 = " + (17 div 5));    // Truncating integer division -> Int (3)
println("17 % 5   = " + (17 % 5));      // Remainder -> Int (2)
println("2 ** 10  = " + (2 ** 10));     // Exponentiation (right-associative)
println("6!       = " + 6!);            // Postfix factorial

// BigInt handles arbitrary-precision integers without overflow
let n: BigInt = 30;
println("30!      = " + n!);

// 2. Compound assignment, increment/decrement & bitwise ops
let acc = 10;
acc += 5;
acc *= 2;
acc++;
let flags = (1 << 3) | 5;
println("acc = " + acc + ", flags = " + flags + ", bit 2 set? " + ((flags & 4) != 0));

// 3. Complex numbers are first-class citizens
let z = 3 + 4i;
println("z = " + z + ", re = " + z.re + ", im = " + z.im);
println("|z| = " + z.abs + ", arg = " + z.arg + ", conj = " + z.conj);

// Euler's identity: e^(iπ) + 1 = 0
let euler = cos(π) + 1i * sin(π);
println("cos(π) + i·sin(π) ~= -1 -> " + (euler ~= -1));

// 4. Math notation: Greek identifiers & implicit multiplication
let r = 2.5;
let θ = π / 3;
let area = π * r ** 2;
let circ = 2π * r;
let poly = 2r ** 2 + 3r + 1;
println("circle(r=" + r + "): area = " + area + ", circ = " + circ);
println("2r² + 3r + 1 = " + poly + ", cos(π/3) ~= 0.5 -> " + (cos(θ) ~= 0.5));

// 5. Approximate equality (\`~=\`) with default (1e-9) or custom tolerance
println("0.1 + 0.2 == 0.3          -> " + ((0.1 + 0.2) == 0.3));
println("0.1 + 0.2 ~= 0.3          -> " + ((0.1 + 0.2) ~= 0.3));
println("2.0001 ~= 2 within 1e-4   -> " + (2.0001 ~= 2 within 1e-4));
println("2.0001 ~= 2 ± 1e-4        -> " + (2.0001 ~= 2 ± 1e-4));

// 6. Standard math functions (trig, logs, rounding, number theory)
println("ln(e³) = " + ln(e ** 3) + ", round(3.7) = " + round(3.7));
println("gcd(48, 18) = " + gcd(48, 18) + ", lcm(12, 18) = " + lcm(12, 18));

// TRY IT:
// Compute the two roots of x² + 2x + 5 = 0 using Complex \`.sqrt\` (e.g. (-16 + 0i).sqrt)!
`,
  },
  {
    id: "03_control_flow.qed",
    badge: "03",
    title: "Control Flow & Optionals",
    subtitle: "Expressions, loops, T? optionals & exhaustive match",
    content: `// ============================================================
// 03. Expression-Oriented Control Flow & Optionals
// Like Rust and Swift, blocks, if, loops, and match produce values.
// ============================================================

import "io";

// 1. Blocks evaluate to their final expression (omit the trailing ';')
const hypotenuse = {
  let a = 3.0;
  let b = 4.0;
  (a ** 2 + b ** 2).sqrt
};
println("hypotenuse = " + hypotenuse);

// 2. \`if / else\` expressions (brace or \`=>\` form) and ternary \`? :\`
let score = 88;
let grade = if score >= 90 => "A"
  else if score >= 80 => "B"
  else => "C";

let delta = -7;
let magnitude = delta < 0 ? -delta : delta;
println("grade = " + grade + ", |delta| = " + magnitude);

// 3. \`while\` loops with \`continue\` and value-returning \`break\`
let i = 0;
let oddSum = 0;
while i < 10 {
  i++;
  if i % 2 == 0 { continue; }
  oddSum += i;
}

// Breaking with a value turns any loop into an Optional (\`T?\`).
// If the loop finishes without hitting \`break\`, it evaluates to \`None\`.
let k = 1;
let firstSqOver50: Int? = while k <= 20 {
  if k * k > 50 { break k; }
  k++;
};
println("oddSum = " + oddSum + ", first k² > 50 -> " + firstSqOver50.unwrapOr(-1));

// 4. \`for\` loops over ranges (\`to\` inclusive, \`until\` exclusive, \`by\` step)
let nums = [3, 7, 12, 19, 25];
let firstEven: Int? = for n in nums {
  if n % 2 == 0 { break n; }
};
println("firstEven.isSome = " + firstEven.isSome + ", value = " + firstEven.unwrapOr(-1));

// Use \`_\` when you don't need the loop variable
let ticks = 0;
for _ in [0 until 4] { ticks++; }
println("ticks = " + ticks);

// 5. Exhaustive \`match\` expressions (multi-patterns \`|\`, signed literals, Optionals)
for x in [-1 to 3] {
  let label = match x {
    -1 => "negative",
    0 => "zero",
    1 | 2 => "small",
    _ => "larger"
  };
  println(x + " -> " + label);
}

let status = match firstEven {
  None => "no even number found",
  12 => "found twelve",
  _ => "found an even number"
};
println("status -> " + status);

// TRY IT:
// 1. Remove 12 from \`nums\` and re-run to watch \`firstEven\` become \`None\`.
// 2. Delete the \`_ =>\` arm in \`match x\` to see QED's exhaustiveness check.
`,
  },
  {
    id: "04_functions.qed",
    badge: "04",
    title: "Functions & Closures",
    subtitle: "Hoisting, computed funcs, overloading & closures",
    content: `// ============================================================
// 04. Functions, Overloading & Closures
// ============================================================

import "io";
import "math";

// 1. Functions with an explicit return type (including \`: Void\`) hoist,
//    allowing forward calls and mutual recursion.
banner("Functions in QED");
println("isEven(6) = " + isEven(6) + ", isOdd(6) = " + isOdd(6));

/// Prints a formatted section header.
func banner(title: String): Void {
  println("=== " + title + " ===");
}

func isEven(n: Int): Boolean => n == 0 ? true : isOdd(n - 1);
func isOdd(n: Int): Boolean => n == 0 ? false : isEven(n - 1);

// 2. Single-expression functions (\`=>\`) & inferred return types
//    (inferred functions must be declared before they are called)
func cube(x: Int) => x ** 3;
println("cube(4) = " + cube(4));

// 3. Parameterless computed functions: omit \`()\` at both definition & call site
/// The golden ratio φ = (1 + √5) / 2.
func phi: Double => (1 + 5.sqrt) / 2;
println("φ = " + phi);

// 4. Static overloading (resolved at compile time by most-specific match)
/// 1D magnitude of a scalar.
func norm(x: Double): Double => x.abs;

/// 2D Euclidean magnitude.
func norm(x: Double, y: Double): Double => (x ** 2 + y ** 2).sqrt;

println("norm(-7) = " + norm(-7) + ", norm(3, 4) = " + norm(3, 4));

// First-class references to overloaded functions are disambiguated by target type
let norm1D: (Double) -> Double = norm;
println("norm1D(-9.5) = " + norm1D(-9.5));

// 5. Higher-order functions & stateful closures
func applyTwice(f: (Int) -> Int, x: Int): Int => f(f(x));
println("applyTwice(cube, 2) = " + applyTwice(cube, 2));

/// Returns a closure that increments and yields its own private counter.
func makeCounter(start: Int): () -> Int {
  let current = start;
  func next(): Int {
    current++;
    return current;
  }
  return next;
}

let c1 = makeCounter(10);
let c2 = makeCounter(100);
println("c1: " + c1() + ", " + c1() + " | c2: " + c2());

// TRY IT:
// Add a 3D overload \`func norm(x: Double, y: Double, z: Double): Double\`
// and verify that \`norm(2, 3, 6)\` evaluates to 7!
`,
  },
  {
    id: "05_collections.qed",
    badge: "05",
    title: "Collections & Value Semantics",
    subtitle: "List, Set, Map, Deque, Heap & deep const safety",
    content: `// ============================================================
// 05. Built-in Collections & Value Semantics
// Coming from Python: collections in QED are VALUE types (like Swift),
// not shared references, copying a List/Map/Vector never aliases it.
// ============================================================

import "io";

// 1. List<T>: literals, ranges, slicing, and Optionals on endpoints
let evens = [0 to 10 by 2];
println("evens = " + evens + ", slice[1:4] = " + evens[1:4]);
println("first = " + evens.first.unwrapOr(-1) + ", last = " + evens.last.unwrapOr(-1));

let unsorted = [4, 1, 3, 2];
println("sorted = " + unsorted.sorted() + ", reversed = " + unsorted.reverse());

// 2. Set<T>: mathematical set algebra (\`union\`, \`inter\`, \`\\\`, \`in\`)
let primes = {2, 3, 5, 7};
let odds = {1, 3, 5, 7, 9};
println("union = " + (primes union odds));
println("inter = " + (primes inter odds));
println("diff  = " + (primes \\ odds) + ", 2 in primes? " + (2 in primes));

// 3. Map<K, V>: empty maps/sets require a type annotation
let scores: Map<String, Int> = {"Ada": 99, "Euler": 100};
scores["Gauss"] = 100;
println("Ada     = " + scores.get("Ada").unwrapOr(0));
println("Noether = " + scores.get("Noether").unwrapOr(0));
println("keys    = " + scores.keys);

// 4. Deque<T> (double-ended queue) & Heap<T> (min-heap priority queue)
let dq = Deque([2, 3]);
dq.pushFront(1);
dq.pushBack(4);
println("deque front/back = " + dq.popFront().unwrapOr(0) + ", " + dq.popBack().unwrapOr(0));

let pq = Heap([5, 1, 4, 2, 3]);
pq.push(0);
println("heap peek = " + pq.peek.unwrapOr(-1) + ", pop = " + pq.pop().unwrapOr(-1));
println("heap sorted = " + pq.toList());

// 5. Value semantics & deep \`const\` immutability
//    Assigning or passing a collection copies its value independently.
//    \`const\` variables and function parameters cannot be mutated in place.
const baseline: List<Int> = [1, 2, 3];
let draft = baseline;
draft.push(4);
println("baseline = " + baseline + " (unchanged!)");
println("draft    = " + draft);

// Function parameters are \`const\` by default; use non-mutating methods or copy to \`let\`.
func withBonus(xs: List<Int>, v: Int): List<Int> => xs.appending(v);
println("withBonus = " + withBonus(baseline, 99));

// TRY IT:
// Try writing \`baseline.push(10);\` above to see QED enforce deep \`const\` safety.
`,
  },
  {
    id: "06_lambdas.qed",
    badge: "06",
    title: "Lambdas & Data Pipelines",
    subtitle: "Arrow lambdas, contextual typing, map/filter/reduce",
    content: `// ============================================================
// 06. Lambdas & Functional Pipelines
// ============================================================

import "io";

// 1. Standalone lambdas: single-expression or block-bodied
const square = (x: Int) => x * x;
const clamp = (x: Double, lo: Double, hi: Double): Double => {
  if x < lo { return lo; }
  if x > hi { return hi; }
  x
};
println("square(7) = " + square(7) + ", clamp(12, 0, 10) = " + clamp(12.0, 0.0, 10.0));

// 2. Contextual type inference: inside pipelines, parameter types are inferred!
const readings = [12.4, -3.0, 15.8, 14.2, -1.5, 18.0, 16.6];

// Keep only positive sensor readings and compute mean & standard deviation
const valid = readings.filter(x => x > 0);
const mean = valid.reduce(0.0, (acc, x) => acc + x) / valid.length;
const variance = valid
  .map(x => (x - mean) ** 2)
  .reduce(0.0, (acc, d) => acc + d) / valid.length;

println("valid readings = " + valid);
println("mean = " + mean + ", stddev = " + variance.sqrt);

// 3. Searching (\`find\` -> T?), predicates (\`any\`/\`all\`), \`flatMap\`, \`sortedBy\`
let firstHigh: Double? = valid.find(x => x > 16.0);
let allPositive = valid.all(x => x > 0);
let hasOutlier = valid.any(x => x > 25.0);
let topDown = valid.sortedBy((a, b) => a > b);

println("first > 16  = " + firstHigh.unwrapOr(-1.0));
println("allPositive = " + allPositive + ", hasOutlier = " + hasOutlier);
println("descending  = " + topDown);

// \`flatMap\` flattens nested Lists; \`_\` ignores unused parameters
let pairs = [1, 2, 3].flatMap(n => [n, n * 10]);
let zeros = [1 to 4].map(_ => 0);
println("flatMap = " + pairs + ", zeros = " + zeros);

// \`forEach\` runs side effects
print("scaled: ");
[1 to 4].forEach(n => print((n * 5) + " "));
println("");

// TRY IT:
// Compute the sum of squares of odd numbers from 1 to 20 in one chained pipeline!
`,
  },
  {
    id: "07_linear_algebra.qed",
    badge: "07",
    title: "Linear Algebra",
    subtitle: "Vector, Matrix, dot/cross, det/inv & solve(A, b)",
    content: `// ============================================================
// 07. First-Class Vectors, Matrices & Linear Systems
// ============================================================

import "io";
import "linalg";

// 1. Vectors use angle brackets \`<...>\`
let u = <1.0, 2.0, 3.0>;
let v = <4.0, 5.0, 6.0>;

println("u + v     = " + (u + v));
println("2 * u     = " + (2 * u));
println("u · v     = " + (u * v));           // Dot product
println("u × v     = " + (u cross v));       // 3D cross product
println("||<3,4>|| = " + <3, 4>.norm + ", unit = " + <3, 4>.unit);

// Functional pipelines work directly on Vectors and Matrices
let posNorm = <1.0, -2.0, 3.0, -4.0>
  .filter(x => x > 0)
  .map(x => x ** 2)
  .reduce(0.0, (a, b) => a + b)
  .sqrt;
println("norm of positive entries = " + posNorm);

// 2. Matrices separate rows with \`;\`
let A = <4.0, 7.0; 2.0, 6.0>;
println("A (" + A.rows + "x" + A.cols + ") = " + A);
println("A^T   = " + A.T);
println("det   = " + A.det + ", trace = " + A.trace);
println("A²    = " + (A ** 2));
println("A^-1  = " + A.inv);
println("A * A^-1 ~= I₂ -> " + (A * A.inv ~= identity(2)));

// 3. Solving linear systems A * x = b for any shape m x n via \`solve\`
//    - Square (m == n): exact LU with partial pivoting
//    - Overdetermined (m > n): least-squares fit via Householder QR
//    - Underdetermined (m < n): minimum-norm solution
let b = <1.0, 2.0>;
let x = solve(A, b);
println("square solve x       = " + x + ", verified? " + ((A * x) ~= b));

let fitLine = solve(<1.0, 0.0; 1.0, 1.0; 1.0, 2.0>, <1.0, 2.0, 4.0>);
let minNorm = solve(<1.0, 1.0, 0.0; 1.0, -1.0, 1.0>, <4.0, 3.0>);
println("line fit [c0, c1]    = " + fitLine);
println("min-norm (2x3)       = " + minNorm);

// 4. Indexing, row iteration, elementwise mapping & constructors
println("A[0, 1] = " + A[0, 1] + ", row 0 = " + A[0]);

let total = 0.0;
for row in A { total += row.sum; }
println("sum of A = " + total);
println("doubled  = " + A.map(c => 2 * c));
println("zeros    = " + zeros(2, 3) + ", zeroVec = " + zeroVec(3));

// Like Lists, Vectors & Matrices have value semantics (no accidental aliasing)
let B = A;
B[0, 0] = 99.0;
println("A[0, 0] is still " + A[0, 0] + " (B[0, 0] = " + B[0, 0] + ")");

// TRY IT:
// Build a 3x3 rotation matrix around the Z axis by θ = π/2 and apply it to <1, 0, 0>!
`,
  },
  {
    id: "08_structs_and_traits.qed",
    badge: "08",
    title: "Structs, Traits & Value Semantics",
    subtitle: "struct, trait :, private(set), mutating, static & with {}",
    content: `// ============================================================
// 08. Structs, Traits & Pure Value Semantics
// QED has no reference classes, structs are pure VALUE types:
//   - Copying a struct creates an independent value (no aliasing)
//   - Equality (\`==\`) compares values structurally
//   - Visibility: \`public\` (default), \`private\`, \`public private(set)\`
//   - Polymorphism is expressed via \`trait\` conformance (\`:\`)
// ============================================================

import "io";
import "math";

// Part 1: Encapsulation, definite initialization, \`static\` & \`mutating func\`
/// Exact rational number p/q kept in lowest terms.
struct Rational {
  // Readable anywhere; writable only inside Rational.
  // Non-optional fields without \`=\` MUST be assigned in every \`init\`.
  public private(set) let num: Int;
  public private(set) let den: Int;

  // Static constants belong to the struct type itself.
  public static const zero: Rational = Rational(0);

  private mutating func normalize(): Void {
    if this.den < 0 {
      this.num = -this.num;
      this.den = -this.den;
    }
    let g = gcd(this.num, this.den);
    if g > 1 {
      this.num = this.num div g;
      this.den = this.den div g;
    }
  }

  /// Overloaded constructors: from an integer or from numerator/denominator.
  func init(n: Int) {
    this.num = n;
    this.den = 1;
  }

  func init(n: Int, d: Int) {
    this.num = n;
    this.den = d == 0 ? 1 : d;
    this.normalize();
  }

  /// Parameterless computed property.
  func toDouble: Double => this.num / this.den;

  /// Pure method: returns a new Rational (works on \`const\` values).
  func add(other: Rational): Rational =>
    Rational(this.num * other.den + other.num * this.den, this.den * other.den);

  /// Mutating method: updates \`this\` in place (only allowed on \`let\` variables).
  mutating func addInPlace(other: Rational): Void {
    this.num = this.num * other.den + other.num * this.den;
    this.den = this.den * other.den;
    this.normalize();
  }

  func format(): String =>
    this.den == 1 ? ("" + this.num) : (this.num + "/" + this.den);
}

const half = Rational(2, 4);
const third = Rational(1, 3);
const sum = half.add(third);
println(half.format() + " + " + third.format() + " = " + sum.format() + " (" + sum.toDouble + ")");

// Value equality works automatically on structs
println("2/4 == 1/2 -> " + (half == Rational(1, 2)));

// Iterative updates stay strictly local to \`running\` (\`Rational.zero\` is untouched)
let running = Rational.zero;
for k in [1 to 4] {
  running.addInPlace(Rational(1, k));
}
println("H_4 = " + running.format() + " (Rational.zero is still " + Rational.zero.format() + ")");

// Part 2: Traits, \`with { ... }\` copy-updates & polymorphism
trait Named {
  func label: String;
}

trait Shape : Named {
  func area: Double;
  func describe(): String;
}

struct Circle : Shape {
  public const label: String;             // satisfies \`Named.label\` directly!
  public private(set) let radius: Double;
  public let note: String?;               // uninitialized Optional defaults to \`None\`

  public static func unit(): Circle => Circle("UnitCircle", 1.0);

  func init(label: String, radius: Double) {
    this.label = label;
    this.radius = radius;
  }

  func area: Double => π * this.radius ** 2;
  func describe(): String => this.label + " (r = " + this.radius + ", area = " + this.area + ")";

  mutating func scale(factor: Double): Void {
    this.radius *= factor;
  }
}

struct Rect : Shape {
  public const label: String;
  public const w: Double;
  public const h: Double;

  func init(label: String, w: Double, h: Double) {
    this.label = label;
    this.w = w;
    this.h = h;
  }

  func area: Double => this.w * this.h;
  func describe(): String => this.label + " (" + this.w + "x" + this.h + ", area = " + this.area + ")";
}

// Copying a struct produces an independent value
const c1 = Circle.unit();
let c2 = c1;
c2.scale(2.5);
println("c1.radius = " + c1.radius + " (unchanged!), c2.radius = " + c2.radius);
println("c1.note is None? " + c1.note.isNone);

// Functional copy-update with \`with { ... }\` (works on \`const\` structs & fields)
const r1 = Rect("Tile", 3.0, 4.0);
const r2 = r1 with { label: "WideTile", w: 6.0 };

// Polymorphic list of any struct conforming to \`Shape\`
let shapes: List<Shape> = [c1, c2, r1, r2];
for s in shapes {
  println(s.label + " -> " + s.describe());
}

// TRY IT:
// 1. Try \`c1.scale(2.0);\` or \`c2.radius = 9.0;\`, QED blocks both at compile time!
// 2. Type \`Circle.\` below to explore static autocomplete, or \`c2.\` for instance members.
`,
  },
  {
    id: "09_error_handling.qed",
    badge: "09",
    title: "Error Handling & File I/O",
    subtitle: "Error trait, typed throws, try/catch/finally & files",
    content: `// ============================================================
// 09. Typed Error Handling & File I/O
// Built-in \`trait Error\` implemented by \`MathError\`, \`BoundsError\`,
// and \`ValueError\` structs. Functions declare \`throws E\` like Swift,
// and \`catch\` matches concrete structs or traits cleanly like Rust.
// ============================================================

import "io";
import "linalg";

// 1. Define a custom error trait & struct implementing \`Error\`
trait SolverError : Error {}

struct SingularError : SolverError {
  public const message: String;
  public const det: Double;

  func init(msg: String, det: Double) {
    this.message = msg;
    this.det = det;
  }
}

/// Solves a square system A * x = b, throwing SingularError if det(A) ≈ 0.
func solveSquare(A: Matrix, b: Vector): Vector throws Error {
  let d = A.det;
  if d ~= 0 within 1e-12 {
    throw SingularError("Matrix is singular", d);
  }
  return solve(A, b);
}

/// Composing throwing functions needs no noisy \`try\` or \`?\` inside formulas.
func normalEquations(A: Matrix, b: Vector): Vector throws Error =>
  solveSquare(A.T * A, A.T * b);

// 2. Top-level scripts may call throwing functions directly
const okA = <4.0, 7.0; 2.0, 6.0>;
const rhs = <1.0, 2.0>;
println("solveSquare = " + solveSquare(okA, rhs));

// 3. Expression-oriented \`try / catch / finally\`
//    Put more specific structs/traits before broader traits like \`Error\`.
const singular = <1.0, 2.0; 2.0, 4.0>;
let solution = try {
  normalEquations(singular, rhs)
} catch {
  e: SingularError => {
    println("Caught SingularError (det=" + e.det + "): " + e.message);
    zeroVec(2)
  },
  e: SolverError => {
    println("Caught SolverError: " + e.message);
    zeroVec(2)
  },
  e: Error => {
    println("Caught Error: " + e.message);
    zeroVec(2)
  }
} finally {
  println("Solver cleanup complete.");
};
println("recovered vector = " + solution);

// 4. Built-in stdlib errors & VM traps are catchable typed errors too
let safeSolve = try { solve(singular, rhs) } catch { _: MathError => zeroVec(2) };
let safeDiv = try { 1 / 0 } catch { _: MathError => 0.0 };
let safeIdx = try { [10, 20][5] } catch { _: BoundsError => -1 };
let safeNum = try { "42x".toInt } catch { e: ValueError => { println("Parse: " + e.message); 0 } };
let missing: Int? = None;
let safeOpt = try { missing.unwrap() } catch { _: ValueError => -1 };
println("traps recovered -> " + safeSolve + ", " + safeDiv + ", " + safeIdx + ", " + safeNum + ", " + safeOpt);

// 5. Reading workspace files safely with \`fileExists\` / \`readLines\` / \`readFile\`
let lines: List<String> = if fileExists("data.txt") {
  try { readLines("data.txt") } catch { _: ValueError => [] }
} else {
  ["(Create a 'data.txt' tab in the IDE to read it here!)"]
};
println("file check -> " + lines[0]);

// TRY IT:
// 1. Remove \`throws Error\` from \`normalEquations\` to see QED catch the unhandled error.
// 2. Swap the \`Error\` arm above \`SingularError\` to see unreachable-arm detection.
`,
  },
  {
    id: "10_calculus_and_plotting.qed",
    badge: "10",
    title: "Calculus, Solvers & Plotting",
    subtitle: "deriv, integrate, solveSystem, leastSquares & plot",
    content: `// ============================================================
// 10. Numerical Calculus, Nonlinear Solvers & Live Plotting
// Run this lesson and check both the Console and Plot panels!
// ============================================================

import "io";
import "math";
import "analysis";
import "plot";

// 1. Higher-order derivatives: \`deriv\`, \`nthDeriv\`, and single-point \`diff\`
//    Consider f(x) = x³ - 3x + 1 (3 real roots, extrema at x = -1 and x = +1).
const f = (x: Double) => x ** 3 - 3x + 1;
const f1 = deriv(f);
const f2 = deriv(f1);
const f3 = nthDeriv(f, 3);

println("f'(0)  = " + f1(0.0) + "  (exact: -3)");
println("f''(1) = " + f2(1.0) + "   (exact:  6)");
println("f'''   = " + f3(0.0) + "   (exact:  6)");
println("d/dx sin(0) = " + diff(sin, 0.0));

// 2. Definite integration & the Fundamental Theorem of Calculus
let area = integrate(f, -2.0, 2.0);
let ftc = integrate(f1, -1.0, 2.0);
println("∫ f(x) dx  [-2, 2] = " + area + " (exact: 4)");
println("∫ f'(x) dx [-1, 2] = " + ftc + " (f(2)-f(-1) = " + (f(2.0) - f(-1.0)) + ")");

// 3. 1D root-finding (\`findZero\` via Brent's method, \`newton\`) & optimization
let r1 = findZero(f, -2.5, -1.0);
let r2 = findZero(f, 0.0, 1.0);
let r3 = newton(f, 2.0);
let xMin = findZero(f1, 0.0, 2.0);
println("roots -> " + r1 + ", " + r2 + ", " + r3);
println("local minimum at x = " + xMin + ", f(xMin) = " + f(xMin));

// 4. Multivariable calculus: gradient, Jacobian & Hessian
let g = grad(v => v[0] ** 2 + 2 * v[0] * v[1] + 3 * v[1] ** 2, <1.0, 2.0>);
let J = jacobian(v => <v[0] ** 2 * v[1], 5 * v[0] + v[1] ** 3>, <2.0, 3.0>);
let H = hessian(v => v[0] ** 3 + 2 * v[0] * v[1] + v[1] ** 2, <1.0, 2.0>);
println("∇g(1, 2) = " + g);
println("Jacobian = " + J);
println("Hessian  = " + H);

// 5. Multivariable nonlinear solvers for F: R^n -> R^m
//    a) Square root system: x² + y² = 5 and x·y = 2 -> <2, 1>
let inter = solveSystem(v => <v[0]**2 + v[1]**2 - 5, v[0] * v[1] - 2>, <2.5, 0.5>);
println("circle ∩ hyperbola = " + inter);

//    b) Preimage F(x) = target: solve <x + y, x² - y> = <3, 3> -> <2, 1>
let pre = solveSystem(v => <v[0] + v[1], v[0]**2 - v[1]>, <3.0, 3.0>, <1.0, 1.0>);
println("preimage solution  = " + pre);

//    c) Overdetermined nonlinear curve fit (R² -> R⁴): y ≈ a * x^b
let fit = leastSquares(
  p => <p[0] * 1**p[1], p[0] * 2**p[1], p[0] * 3**p[1], p[0] * 4**p[1]>,
  <2.0, 8.0, 18.0, 32.0>,
  <1.0, 1.5>
);
println("fitted y = a·x^b   -> a = " + fit[0] + ", b = " + fit[1]);

// 6. Visualizing curves & discovered points in the IDE plot panel
clearPlot();
plot(f, -2.2, 2.2);
plot(f1, -2.2, 2.2);
scatter([r1, r2, r3], [0.0, 0.0, 0.0]);

// TRY IT:
// Replace the plot calls above with a complex parametric rose curve:
//   clearPlot();
//   plotComplex(t => (1 + 0.35 * cos(5 * t)) * (cos(t) + 1i * sin(t)), 0, 2π);
`,
  },
  {
    id: "11_enums.qed",
    badge: "11",
    title: "Enums & Algebraic Data Types",
    subtitle: "Unit & named-field variants, recursive trees & Error enums",
    content: `// ============================================================
// 11. Tagged Enums & Algebraic Data Types
// Enums represent a closed, finite set of cases, every variant
// is a pure value type with automatic structural \`==\`, \`toString\`,
// Map/Set key support, methods, and \`trait\` conformance.
// ============================================================

import "io";

// 1. Unit enums & exhaustive \`match\`
//    Because an enum's variants are fixed, \`match\` verifies that
//    every case is handled without needing a \`_\` fallback!
enum Direction {
  North,
  South,
  East,
  West,

  public static const origin: Direction = Direction.North;

  /// Pure method using \`this\` and exhaustive \`match\`.
  func opposite(): Direction => match this {
    Direction.North => Direction.South,
    Direction.South => Direction.North,
    Direction.East => Direction.West,
    Direction.West => Direction.East,
  };

  /// Parameterless computed property.
  func dx: Int => match this {
    Direction.East => 1,
    Direction.West => -1,
    Direction.North | Direction.South => 0,
  };

  func dy: Int => match this {
    Direction.North => 1,
    Direction.South => -1,
    Direction.East | Direction.West => 0,
  };
}

let heading = Direction.origin;
println("heading  = " + heading + " -> step (" + heading.dx + ", " + heading.dy + ")");
println("opposite = " + heading.opposite());

// Enum values work directly as Map keys and Set elements
let counts: Map<Direction, Int> = {
  Direction.North: 3,
  Direction.East: 2,
};
println("North steps recorded = " + counts[Direction.North]);

// 2. Named-field payload variants & recursive mathematical ASTs
//    Optional fields (like \`tag: String?\`) may be omitted and default to \`None\`.
enum Expr {
  Zero,
  Lit { value: Double, tag: String? },
  Var { name: String },
  Binary { op: String, left: Expr, right: Expr },

  public static const one: Expr = Expr.Lit { value: 1.0 };

  func isZero: Boolean => this == Expr.Zero;
}

// Build the symbolic expression: (2 * x) + 1
const twoX = Expr.Binary {
  op: "*",
  left: Expr.Lit { value: 2.0 },
  right: Expr.Var { name: "x" },
};
const poly = Expr.Binary {
  op: "+",
  left: twoX,
  right: Expr.one,
};

println("poly = " + poly);
println("structural equality -> " + (Expr.Lit { value: 2 } == Expr.Lit { value: 2.0, tag: None }));
println("Zero.isZero         -> " + Expr.Zero.isZero);

// 3. Enums implementing traits (including \`trait Error\`)
enum SolverStatus : Error {
  SingularMatrix { det: Double },
  MaxIterations { steps: Int },
  InvalidBracket,

  func message: String => match this {
    SolverStatus.InvalidBracket => "Bracket endpoints must have opposite signs.",
    _ => "Solver stopped: " + this.toString,
  };
}

func checkDet(d: Double): Double throws SolverStatus {
  if d ~= 0 {
    throw SolverStatus.SingularMatrix { det: d };
  }
  return 1.0 / d;
}

let outcome = try {
  "inv det = " + checkDet(0.0)
} catch {
  e: SolverStatus => "Caught SolverStatus -> " + e.message
};
println(outcome);

// TRY IT:
// 1. Delete the \`Direction.West\` arm in \`opposite()\` to see QED's exhaustiveness check!
// 2. Type \`Expr.\` on a new line to inspect all variants & their named fields via autocomplete.
`,
  },
  {
    id: "12_pattern_matching.qed",
    badge: "12",
    title: "Pattern Matching & Symbolic Math",
    subtitle: "Named destructuring, as : Type, Some/None, guards & ASTs",
    content: `// ============================================================
// 12. Pattern Matching & Symbolic Differentiation
// QED's \`match\` supports named field destructuring (order-independent!),
// \`as alias: Type\` runtime type narrowing, \`Some(x)\`/\`None\` unwrapping,
// \`if\` guards, and mandatory compile-time exhaustiveness checks.
// ============================================================

import "io";
import "math";

// 1. Struct & Trait destructuring with \`as alias: Type\`
trait Node {
  func value: Int;
}

struct Leaf : Node {
  public const v: Int;
  func init(v: Int) { this.v = v; }
  func value: Int => this.v;
}

struct Boxed {
  public const inner: Node;
  public const weight: Int;
  func init(inner: Node, weight: Int) {
    this.inner = inner;
    this.weight = weight;
  }
}

let b = Boxed(Leaf(29), 13);

// Extract fields by name (any order), narrow \`inner\` to \`Leaf\` as \`leaf\`:
let score = match b {
  Boxed { weight, inner as leaf: Leaf } => leaf.value + weight,
  Boxed { inner } => inner.value,
};
println("destructured score = " + score);

// 2. Optionals (\`Some\` / \`None\`) & math-friendly \`if\` guards
//    Use \`if\` guards to compare against existing constants or with \`~=\`.
func describeAngle(angle: Double?): String => match angle {
  None => "undefined angle",
  Some(θ) if θ ~= 0 => "0 rad (aligned)",
  Some(θ) if θ ~= π / 2 => "π/2 rad (perpendicular)",
  Some(θ) if θ ~= π => "π rad (opposite)",
  Some(θ) => θ + " rad",
};

println("angle(π/2)  -> " + describeAngle(π / 2));
println("angle(None) -> " + describeAngle(None));

// 3. Symbolic Algebra: evaluate, simplify & differentiate an expression tree
enum Expr {
  Lit { value: Double },
  Var { name: String },
  Binary { op: String, left: Expr, right: Expr },
}

func formatExpr(e: Expr): String => match e {
  Expr.Lit { value } => "" + value,
  Expr.Var { name } => name,
  Expr.Binary { op, left, right } =>
    "(" + formatExpr(left) + " " + op + " " + formatExpr(right) + ")",
};

func eval(e: Expr, x: Double): Double => match e {
  Expr.Lit { value } => value,
  Expr.Var { name } if name == "x" => x,
  Expr.Var {} => 0.0,
  Expr.Binary { op: "+", left, right } => eval(left, x) + eval(right, x),
  Expr.Binary { op: "-", left, right } => eval(left, x) - eval(right, x),
  Expr.Binary { op: "*", left, right } => eval(left, x) * eval(right, x),
  Expr.Binary {} => 0.0,
};

/// Symbolic differentiation: d/dv of an Expr (sum & product rules).
func diffSym(e: Expr, v: String): Expr => match e {
  Expr.Lit {} => Expr.Lit { value: 0.0 },
  Expr.Var { name } if name == v => Expr.Lit { value: 1.0 },
  Expr.Var {} => Expr.Lit { value: 0.0 },
  Expr.Binary { op: "+", left, right } =>
    Expr.Binary { op: "+", left: diffSym(left, v), right: diffSym(right, v) },
  Expr.Binary { op: "-", left, right } =>
    Expr.Binary { op: "-", left: diffSym(left, v), right: diffSym(right, v) },
  Expr.Binary { op: "*", left, right } =>
    Expr.Binary {
      op: "+",
      left: Expr.Binary { op: "*", left: diffSym(left, v), right: right },
      right: Expr.Binary { op: "*", left: left, right: diffSym(right, v) },
    },
  Expr.Binary {} => Expr.Lit { value: 0.0 },
};

/// Algebraic simplification using nested patterns & guards.
func simplify(e: Expr): Expr => match e {
  Expr.Binary { op, left, right } => {
    let node = Expr.Binary { op: op, left: simplify(left), right: simplify(right) };
    match node {
      Expr.Binary { op: "+", left: Expr.Lit { value as a }, right: Expr.Lit { value as b } } => Expr.Lit { value: a + b },
      Expr.Binary { op: "*", left: Expr.Lit { value as a }, right: Expr.Lit { value as b } } => Expr.Lit { value: a * b },
      Expr.Binary { op: "+", left: Expr.Lit { value }, right } if value ~= 0 => right,
      Expr.Binary { op: "+", left, right: Expr.Lit { value } } if value ~= 0 => left,
      Expr.Binary { op: "*", left: Expr.Lit { value }, right: _ } if value ~= 0 => Expr.Lit { value: 0.0 },
      Expr.Binary { op: "*", left: _, right: Expr.Lit { value } } if value ~= 0 => Expr.Lit { value: 0.0 },
      Expr.Binary { op: "*", left: Expr.Lit { value }, right } if value ~= 1 => right,
      Expr.Binary { op: "*", left, right: Expr.Lit { value } } if value ~= 1 => left,
      other => other,
    }
  },
  leaf => leaf,
};

// Build f(x) = x * x + 3 * x + 2
const x = Expr.Var { name: "x" };
const f = Expr.Binary {
  op: "+",
  left: Expr.Binary {
    op: "+",
    left: Expr.Binary { op: "*", left: x, right: x },
    right: Expr.Binary { op: "*", left: Expr.Lit { value: 3.0 }, right: x },
  },
  right: Expr.Lit { value: 2.0 },
};

const df = simplify(diffSym(f, "x"));
println("f(x)  = " + formatExpr(f));
println("f'(x) = " + formatExpr(df));
println("f(4)  = " + eval(f, 4.0) + ", f'(4) = " + eval(df, 4.0));

// TRY IT:
// 1. Add a \`Neg { inner: Expr }\` variant to \`Expr\`, QED will immediately flag
//    every \`match\` in \`formatExpr\`, \`eval\`, \`diffSym\`, and \`simplify\` that needs updating!
// 2. Delete \`Expr.Var {}\` in \`eval\` to see why guarded arms don't satisfy exhaustiveness.
`,
  },
  {
    id: "13_operators_and_inout.qed",
    badge: "13",
    title: "Operators, Autodiff & inout",
    subtitle: "static func +, Dual numbers & copy-in/copy-out inout",
    content: `// ============================================================
// 13. Operator Overloading & \`inout\` Parameters
//   - Any \`struct\` or \`enum\` can overload operators with \`static func <op>\`.
//   - \`inout\` parameters enable explicit, aliasing-free in-place updates
//     using copy-in / copy-out value semantics.
// ============================================================

import "io";
import "math";
import "linalg";

// 1. Overloaded arithmetic on a custom \`Rational\` struct
struct Rational {
  public private(set) let num: Int;
  public private(set) let den: Int;

  private mutating func normalize(): Void {
    if this.den < 0 {
      this.num = -this.num;
      this.den = -this.den;
    }
    let g = gcd(this.num, this.den);
    if g > 1 {
      this.num = this.num div g;
      this.den = this.den div g;
    }
  }

  func init(n: Int) {
    this.num = n;
    this.den = 1;
  }

  func init(n: Int, d: Int) {
    this.num = n;
    this.den = d == 0 ? 1 : d;
    this.normalize();
  }

  func toDouble: Double => this.num / this.den;
  func format(): String =>
    this.den == 1 ? ("" + this.num) : (this.num + "/" + this.den);

  // Binary, unary, symmetric scalar, throwing, and \`~=\` operators
  static func +(a: Rational, b: Rational): Rational =>
    Rational(a.num * b.den + b.num * a.den, a.den * b.den);
  static func -(a: Rational, b: Rational): Rational =>
    Rational(a.num * b.den - b.num * a.den, a.den * b.den);
  static func -(r: Rational): Rational => Rational(-r.num, r.den);
  static func *(a: Rational, b: Rational): Rational =>
    Rational(a.num * b.num, a.den * b.den);
  static func *(k: Int, r: Rational): Rational => Rational(k * r.num, r.den);
  static func *(r: Rational, k: Int): Rational => Rational(r.num * k, r.den);
  static func /(a: Rational, b: Rational): Rational throws MathError {
    if b.num == 0 { throw MathError("Rational division by zero"); }
    return Rational(a.num * b.den, a.den * b.num);
  }
  static func ==(a: Rational, b: Rational): Boolean => a.num * b.den == b.num * a.den;
  static func <(a: Rational, b: Rational): Boolean => a.num * b.den < b.num * a.den;
  static func ~=(a: Rational, b: Rational, tol: Double): Boolean =>
    a.toDouble ~= b.toDouble within tol;
}

const half = Rational(1, 2);
const third = Rational(1, 3);

// Unary \`-\`, implicit multiplication (\`2third\`), compound \`+=\`, and auto \`!=\`
let expr = -half + 2third;
let acc = half;
acc += third;
println("-1/2 + 2*(1/3) = " + expr.format() + ", 1/2 + 1/3 = " + acc.format());
println("half != third? " + (half != third) + ", 1/3 ~= 333/1000 (±1e-3)? " + (third ~= Rational(333, 1000) within 1e-3));

let safeDiv = try {
  half / Rational(0)
} catch {
  e: MathError => {
    println("Caught operator error: " + e.message);
    Rational(0)
  }
};

// 2. Exact Forward-Mode Automatic Differentiation with Dual Numbers!
//    A dual number (a + b·ε, with ε² = 0) carries both f(x) and f'(x).
struct Dual {
  public const val: Double;
  public const der: Double;

  func init(val: Double, der: Double) {
    this.val = val;
    this.der = der;
  }

  public static func variable(x: Double): Dual => Dual(x, 1.0);

  static func +(a: Dual, b: Dual): Dual => Dual(a.val + b.val, a.der + b.der);
  static func +(a: Dual, c: Double): Dual => Dual(a.val + c, a.der);
  static func +(c: Double, a: Dual): Dual => Dual(c + a.val, a.der);
  static func -(a: Dual, b: Dual): Dual => Dual(a.val - b.val, a.der - b.der);
  static func -(a: Dual): Dual => Dual(-a.val, -a.der);
  static func *(a: Dual, b: Dual): Dual =>
    Dual(a.val * b.val, a.der * b.val + a.val * b.der);
  static func *(c: Double, a: Dual): Dual => Dual(c * a.val, c * a.der);
  static func *(a: Dual, c: Double): Dual => Dual(a.val * c, a.der * c);
  static func **(a: Dual, n: Int): Dual =>
    Dual(a.val ** n, n * (a.val ** (n - 1)) * a.der);
}

func sinD(d: Dual): Dual => Dual(sin(d.val), cos(d.val) * d.der);
func diffAD(f: (Dual) -> Dual, x: Double): Double => f(Dual.variable(x)).der;

// Evaluate f(x) = x³ + 2x² - 5x + 1 and its exact derivative at x = 2
const x = Dual.variable(2.0);
const poly = x ** 3 + 2.0 * x ** 2 - 5.0 * x + 1.0;
println("f(2) = " + poly.val + ", exact f'(2) = " + poly.der);

// Exact derivative of sin(t²) + 3t at t = 1 -> 2·cos(1) + 3
let exactSlope = diffAD(t => sinD(t ** 2) + 3.0 * t, 1.0);
println("d/dt [sin(t²) + 3t] at t=1 -> " + exactSlope + " (analytic: " + (2 * cos(1.0) + 3) + ")");

// 3. \`inout\` parameters: explicit, safe in-place mutations
func swap(inout a: Double, inout b: Double): Void {
  let tmp = a;
  a = b;
  b = tmp;
}

func swapRows(inout r1: Vector, inout r2: Vector): Void {
  let tmp = r1;
  r1 = r2;
  r2 = tmp;
}

func scaleRow(inout r: Vector, factor: Double): Void {
  r = factor * r;
}

func addScaledRow(inout target: Vector, source: Vector, factor: Double): Void {
  target = target + factor * source;
}

let u = 3.0;
let v = 7.0;
swap(inout u, inout v);
println("after swap -> u = " + u + ", v = " + v);

// Elementary row operations directly on rows of a Matrix!
let M = <0.0, 2.0, 4.0; 1.0, 3.0, 5.0>;
swapRows(inout M[0], inout M[1]);
scaleRow(inout M[1], 0.5);
addScaledRow(inout M[0], M[1], -3.0);
println("RREF(M) = " + M);

// TRY IT:
// 1. Try \`swap(inout u, inout u);\`, QED rejects overlapping \`inout\` aliases at compile time!
// 2. Add \`func expD(d: Dual): Dual\` to differentiate e^(x²) with zero truncation error.
`,
  },
];