export const QED_TUTORIALS = [
  {
    id: "01_basics.qed",
    badge: "01",
    title: "Basics, Numerics & Math",
    subtitle: "let/const, BigInt !, Complex, 2π, ~=, ±",
    content: `// ============================================================
// Lesson 1: Basics, Numerics & Math
// Click "▶ Run" (top right) to execute, or hover any symbol!
// ============================================================

import "io";
import "math";

/// Immutable constant (cannot be reassigned or mutated).
const greeting = "Welcome to QED!";
println(greeting);

/// Mutable variable with inferred type Int.
let count = 3;
count = count + 1;
println("count = " + count);

// Numeric tower: Int -> BigInt -> Float -> Double -> Complex
let big: BigInt = 25;
println("25! = " + big!);

let z: Complex = 3 + 4i;
println("z = " + z + ", |z| = " + z.abs + ", conj = " + z.conj);

// Implicit multiplication & approximate equality (~=, within / ±)
let r = 2.0;
let area = π * r ** 2;
let circ = 2π * r;
println("circle area = " + area + ", circ = " + circ);
println("sin(π) ~= 0 -> " + (sin(π) ~= 0));
println("1/10 + 2/10 ~= 3/10 -> " + ((1 / 10 + 2 / 10) ~= (3 / 10)));
println("2.0001 ~= 2 within 1e-4 -> " + (2.0001 ~= 2 within 1e-4));
println("2.0001 ~= 2 ± 1e-4 -> " + (2.0001 ~= 2 ± 1e-4));

// print writes without a newline; println adds one
print("Step ");
print(1);
println(" complete!");

// TRY IT:
// 1. Hover over \`greeting\`, \`z\`, \`abs\`, or \`π\` to inspect their docs.
// 2. Type \`z.\` below to explore Complex properties with autocomplete.
`,
  },
  {
    id: "02_control_flow.qed",
    badge: "02",
    title: "Expressions, Loops & Match",
    subtitle: "blocks, if/=>, break <value> -> T?, match",
    content: `// ============================================================
// Lesson 2: Expressions, Control Flow & Optionals
// Blocks, if, loops, and match all evaluate to typed values.
// ============================================================

import "io";

// 1. Blocks evaluate to their final expression (omit the trailing ';')
const hypotenuse = {
  let a = 3.0;
  let b = 4.0;
  (a ** 2 + b ** 2).sqrt
};
println("hypotenuse = " + hypotenuse);

// 2. if / else expressions (brace or '=>' syntax)
let score = 88;
let grade = if score >= 90 => "A"
  else if score >= 80 => "B"
  else => "C";
println("grade = " + grade);

// 3. Loops with \`break <value>\` produce an Optional (\`T?\`)
let nums = [3, 7, 12, 19, 25];
let firstEven: Int? = for n in nums {
  if n % 2 == 0 {
    break n;
  }
};
println("firstEven.isSome = " + firstEven.isSome);
println("firstEven = " + firstEven.unwrapOr(-1));

// 4. Exhaustive match expressions with multi-patterns ('|')
for x in [0 to 4] {
  let label = match x {
    0 => "zero",
    1 | 2 => "small",
    3 => "three",
    _ => "many"
  };
  println(x + " -> " + label);
}

// TRY IT:
// Remove 12 from \`nums\` and run again to see \`unwrapOr(-1)\` kick in.
`,
  },
  {
    id: "03_functions.qed",
    badge: "03",
    title: "Functions, Overloading & Closures",
    subtitle: ": Void hoisting, =>, overloads, closures",
    content: `// ============================================================
// Lesson 3: Functions, Overloading, Closures & Doc Comments
// ============================================================

import "io";
import "math";

// 1. Explicit return types (including : Void) hoist so you can call early
banner("Functions & Overloading");

/// Prints a formatted section header.
func banner(title: String): Void {
  println("=== " + title + " ===");
}

// 2. Parameterless auto-invoked functions (no '()' needed at call site)
/// Computes the golden ratio φ = (1 + √5) / 2.
func phi: Double => (1 + 5.sqrt) / 2;
println("phi = " + phi);

// 3. Function overloading (resolved statically by most-specific match)
/// Area of a circle given its radius.
func area(r: Double): Double => π * r ** 2;

/// Area of a rectangle given width and height.
func area(w: Double, h: Double): Double => w * h;

println("circle(3) = " + area(3));
println("rect(4, 5) = " + area(4, 5));

// 4. First-class functions & stateful closures
/// Creates an incrementing counter starting after \`start\`.
func makeCounter(start: Int): () -> Int {
  let n = start;
  func next(): Int {
    n = n + 1;
    return n;
  }
  return next;
}

let counter = makeCounter(10);
println("counter: " + counter() + ", " + counter() + ", " + counter());

// TRY IT:
// Hover over \`phi\`, \`banner\`, or \`area(3)\` to read their /// doc cards!
`,
  },
  {
    id: "04_linalg_collections.qed",
    badge: "04",
    title: "Linear Algebra, Collections & Values",
    subtitle: "Vector, Matrix, Set/Map/Heap, value semantics",
    content: `// ============================================================
// Lesson 4: Linear Algebra, Collections & Value Semantics
// ============================================================

import "io";
import "linalg";

// 1. Vectors: dot product ('*'), cross product ('cross'), norm & unit
let u = <1.0, 0.0, 0.0>;
let v = <0.0, 1.0, 0.0>;
let w = u cross v;
println("u cross v = " + w);
println("u * v = " + (u * v) + ", ||<3, 4>|| = " + <3, 4>.norm);

// 2. Matrices: transpose (.T), determinant (.det), inverse (.inv)
let A = <4.0, 7.0; 2.0, 6.0>;
let Ainv = A.inv;
println("A = " + A);
println("det(A) = " + A.det + ", trace(A) = " + A.trace);
println("A * A^-1 ~= I2 -> " + (A * Ainv ~= identity(2)));

// 3. Dynamic ranges, lists & slicing
let evens = [0 to 10 by 2];
println("evens = " + evens + ", slice[1:4] = " + evens[1:4]);

// 4. Set algebra (union, inter, \\)
let s1 = {1, 2, 3};
let s2 = {2, 3, 4};
println("union = " + (s1 union s2));
println("inter = " + (s1 inter s2));
println("diff  = " + (s1 \\ s2));

// 5. Maps & Min-Heaps
let scores = {"Ada": 99, "Euler": 100};
println("Ada -> " + scores.get("Ada").unwrapOr(0));

let pq = Heap([5, 1, 4, 2, 3]);
println("sorted via Heap = " + pq.toList());

// 6. Mutable value semantics & deep \`const\` immutability
// Copying a List/Vector/Matrix creates an independent value; \`const\` prevents mutation.
const orig: List<Int> = [1 to 5];
let copy = orig;
copy.push(10);
println("orig = " + orig);
println("copy = " + copy);

// TRY IT:
// 1. Try adding \`orig.push(99);\` above, QED rejects mutating a \`const\` list!
// 2. Type \`A.\` or \`pq.\` below (or press Ctrl+Space) to see all members.
`,
  },
  {
    id: "05_classes.qed",
    badge: "05",
    title: "Classes, Inheritance & super",
    subtitle: "inherits, multiple init, super, overrides",
    content: `// ============================================================
// Lesson 5: Classes, Inheritance, Overloading & super
// ============================================================

import "io";
import "math";

/// Base class for 2D geometric shapes.
class Shape {
  /// Display label of the shape.
  let label: String = "Shape";

  func init() {}
  func init(label: String) {
    this.label = label;
  }

  /// Surface area of the shape.
  func area(): Double => 0.0;

  /// Human-readable summary.
  func describe(): String => this.label + " (area = " + this.area() + ")";
}

/// Circle defined by its radius.
class Circle inherits Shape {
  let radius: Double = 1.0;

  /// Creates a unit circle.
  func init() {
    super.init("UnitCircle");
  }

  /// Creates a circle with a custom radius.
  func init(radius: Double) {
    super.init("Circle");
    this.radius = radius;
  }

  func area(): Double => π * this.radius ** 2;
  func describe(): String => super.describe() + ", r = " + this.radius;
}

/// Axis-aligned rectangle.
class Rect inherits Shape {
  let w: Double = 1.0;
  let h: Double = 1.0;

  func init(w: Double, h: Double) {
    super.init("Rect");
    this.w = w;
    this.h = h;
  }

  func area(): Double => this.w * this.h;
}

// Polymorphic list of shapes
let shapes: List<Shape> = [Circle(), Circle(2.5), Rect(3.0, 4.0)];
for s in shapes {
  println(s.describe());
}

// TRY IT:
// Add a \`class Square inherits Rect\` with \`func init(side: Double)\`
// calling \`super.init(side, side)\`, and append \`Square(5.0)\` to \`shapes\`!
`,
  },
  {
    id: "06_error_handling.qed",
    badge: "06",
    title: "Typed throws & try / catch",
    subtitle: "Error hierarchy, throws E, catch arms, finally",
    content: `// ============================================================
// Lesson 6: Typed throws & match-style try / catch / finally
// ============================================================

import "io";
import "linalg";

/// Custom error subclass inheriting from built-in MathError.
class SingularError inherits MathError {
  func init(msg: String) {
    super.init(msg);
  }
}

/// Solves A * x = b, explicitly declaring that it may throw MathError.
func solve(A: Matrix, b: Vector): Vector throws MathError {
  if A.det ~= 0 within 1e-12 {
    throw SingularError("Matrix is singular (det = 0)");
  }
  return A.inv * b;
}

/// Composing throwing functions stays clean: no '?' or 'try' clutter in formulas.
func leastSquares(A: Matrix, b: Vector): Vector throws MathError =>
  solve(A.T * A, A.T * b);

// 1. Top-level scripts can call throwing functions directly
const A = <4.0, 7.0; 2.0, 6.0>;
const b = <1.0, 2.0>;
println("solve(A, b) = " + solve(A, b));

// 2. Expression-oriented, match-style try / catch / finally
const singular = <1.0, 2.0; 2.0, 4.0>;
let fallback = try {
  leastSquares(singular, b)
} catch {
  e: SingularError => {
    println("Caught SingularError: " + e.message);
    zeroVec(2)
  },
  e: MathError => {
    println("Caught MathError: " + e.message);
    zeroVec(2)
  }
} finally {
  println("Solver finished.");
};
println("fallback = " + fallback);

// 3. Built-in VM traps are catchable as MathError, BoundsError, or ValueError
let safeDiv = try { 1 / 0 } catch { e: MathError => { println(e); 0.0 } };
let safeIdx = try { [10, 20][5] } catch { _: BoundsError => -1 };
let missing: Int? = None;
let safeOpt = try { missing.unwrap() } catch { _: ValueError => 0 };
println("recovered: " + safeDiv + ", " + safeIdx + ", " + safeOpt);

// TRY IT:
// 1. Remove \`throws MathError\` from \`leastSquares\` to see QED catch the
//    unhandled error at compile time!
// 2. Swap the \`MathError\` arm above \`SingularError\` to see unreachable
//    catch-arm detection in action.
`,
  },
];