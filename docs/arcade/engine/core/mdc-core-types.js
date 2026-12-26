/**
 * MDC Core — Representational Data Types (Monomorphic V8 Shapes)
 * Zero cross-dependencies (C_e = 0).
 * Provides: Vec2 (alias Point), Dimensions, Rect, Circle, Segment, GameEvent, SparkSpec, RingSpec
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  class Vec2 {
    constructor(x = 0, y = 0) {
      this.x = +x || 0;
      this.y = +y || 0;
    }
    set(x, y)       { this.x = x; this.y = y; return this; }
    copy(other)     { this.x = other.x; this.y = other.y; return this; }
    add(other)      { this.x += other.x; this.y += other.y; return this; }
    sub(other)      { this.x -= other.x; this.y -= other.y; return this; }
    scale(s)        { this.x *= s; this.y *= s; return this; }
    addScaled(v, s) { this.x += v.x * s; this.y += v.y * s; return this; }
    dot(other)      { return this.x * other.x + this.y * other.y; }
    lengthSq()      { return this.x * this.x + this.y * this.y; }
    length()        { return Math.hypot(this.x, this.y); }
    normalise() {
      const len = Math.hypot(this.x, this.y);
      if (len > 1e-6) { this.x /= len; this.y /= len; }
      return this;
    }
    equals(other, eps = 1e-5) {
      return Math.abs(this.x - other.x) <= eps && Math.abs(this.y - other.y) <= eps;
    }
    clone()         { return new Vec2(this.x, this.y); }
  }
  Vec2.ZERO = Object.freeze(new Vec2(0, 0));

  class Dimensions {
    constructor(width = 0, height = 0) {
      this.width = +width || 0;
      this.height = +height || 0;
    }
    set(width, height) { this.width = width; this.height = height; return this; }
    copy(other)        { this.width = other.width; this.height = other.height; return this; }
    area()             { return this.width * this.height; }
    aspect()           { return this.height > 0 ? this.width / this.height : 1; }
    equals(other, eps = 1e-5) {
      return Math.abs(this.width - other.width) <= eps && Math.abs(this.height - other.height) <= eps;
    }
    clone()            { return new Dimensions(this.width, this.height); }
  }
  Dimensions.ZERO = Object.freeze(new Dimensions(0, 0));

  class Rect {
    constructor(x = 0, y = 0, width = 0, height = 0) {
      this.x = +x || 0;
      this.y = +y || 0;
      this.width = +width || 0;
      this.height = +height || 0;
    }
    set(x, y, width, height) {
      this.x = x; this.y = y; this.width = width; this.height = height;
      return this;
    }
    setFromCenter(a, b, c, d) {
      if (typeof a === 'number') {
        this.width = c; this.height = d;
        this.x = a - c * 0.5; this.y = b - d * 0.5;
      } else if (typeof b === 'number') {
        this.width = b; this.height = c;
        this.x = a.x - b * 0.5; this.y = a.y - c * 0.5;
      } else {
        this.width = b.width; this.height = b.height;
        this.x = a.x - b.width * 0.5; this.y = a.y - b.height * 0.5;
      }
      return this;
    }
    setFromCentre(a, b, c, d) { return this.setFromCenter(a, b, c, d); }
    containsPoint(pt) {
      return pt.x >= this.x && pt.x <= this.x + this.width &&
             pt.y >= this.y && pt.y <= this.y + this.height;
    }
    intersects(other) {
      return this.x < other.x + other.width && this.x + this.width > other.x &&
             this.y < other.y + other.height && this.y + this.height > other.y;
    }
    clone() { return new Rect(this.x, this.y, this.width, this.height); }
  }

  class Circle {
    constructor(x = 0, y = 0, radius = 0) {
      this.x = +x || 0;
      this.y = +y || 0;
      this.radius = +radius || 0;
    }
    set(x, y, radius)    { this.x = x; this.y = y; this.radius = radius; return this; }
    setAt(point, radius) { this.x = point.x; this.y = point.y; this.radius = radius; return this; }
    clone()              { return new Circle(this.x, this.y, this.radius); }
  }

  class Segment {
    constructor(ax = 0, ay = 0, bx = 0, by = 0) {
      this.a = new Vec2(ax, ay);
      this.b = new Vec2(bx, by);
    }
    setPoints(pointA, pointB) {
      this.a.copy(pointA);
      this.b.copy(pointB);
      return this;
    }
  }

  class GameEvent {
    constructor(type = 0, position = null, velocity = null, value = 1, colour = 0, flags = 0) {
      this.type = type | 0;
      this.position = position ? new Vec2(position.x, position.y) : new Vec2(0, 0);
      this.velocity = velocity ? new Vec2(velocity.x, velocity.y) : new Vec2(0, 0);
      this.value = value;
      this.colour = colour;
      this.flags = flags;
    }
    set(type, position, velocity = Vec2.ZERO, value = 1, colour = 0, flags = 0) {
      this.type = type | 0;
      this.position.copy(position);
      this.velocity.copy(velocity);
      this.value = value;
      this.colour = colour;
      this.flags = flags;
      return this;
    }
    reset() {
      this.type = 0;
      this.position.set(0, 0);
      this.velocity.set(0, 0);
      this.value = 1;
      this.colour = 0;
      this.flags = 0;
      return this;
    }
  }

  class SparkSpec {
    constructor(colour = '#facc15', radius = 3, life = 0.42, speed = 160, count = 12) {
      this.colour = colour;
      this.radius = radius;
      this.life = life;
      this.speed = speed;
      this.count = count;
    }
  }

  class RingSpec {
    constructor(colour = '#facc15', expandSpeed = 210, life = 0.42, startRadius = 8) {
      this.colour = colour;
      this.expandSpeed = expandSpeed;
      this.life = life;
      this.startRadius = startRadius;
    }
  }

  NS.Types = Object.freeze({
    Point: Vec2,
    Vec2,
    Dimensions,
    Rect,
    Circle,
    Segment,
    GameEvent,
    SparkSpec,
    RingSpec
  });
})(typeof window !== 'undefined' ? window : globalThis);
