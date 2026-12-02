export const QED_TUTORIALS = [
  {
    id: "01_basics.qed",
    badge: "01",
    title: "Basics, Numerics & Math",
    subtitle: "let/const, BigInt !, Complex, 2π, ~=, print",
    content: `// ============================================================
// Lesson 1: Basics, Numerics & Math
// Click "▶ Run" (top right) to execute, or hover any symbol!
// ============================================================

import "io";
import "math";

/// Immutable constant (cannot be reassigned).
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

// Implicit multiplication & approximate equality (~=)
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
    title: "Linear Algebra & Collections",
    subtitle: "Vector, Matrix, cross, .det/.inv, Set, Map, Heap",
    content: `// ============================================================
// Lesson 4: Linear Algebra & Collections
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

// TRY IT:
// Type \`A.\` or \`pq.\` below (or press Ctrl+Space) to see all members.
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
];