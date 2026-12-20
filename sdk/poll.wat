(module
  (import "omega" "rect" (func $rect (param i32 i32 i32 i32 i32)))
  (import "omega" "label" (func $label (param i32 i32 i32 i32 i32)))
  (func (export "render") (param $ms i32) (param $value i32)
    (call $rect (i32.const 55) (i32.const 728) (i32.const 490) (i32.const 180) (i32.const 0))
    (call $label (i32.const 81) (i32.const 752) (i32.const 432) (i32.const 72) (i32.const 2))
    (call $rect (i32.const 81) (i32.const 848) (i32.const 440) (i32.const 22) (i32.const 3))
    (if (local.get $value) (then
      (call $rect (i32.const 81) (i32.const 848)
        (i32.div_u (i32.mul (local.get $value) (i32.const 440)) (i32.const 100))
        (i32.const 22) (i32.const 1))))
    (call $rect (i32.add (i32.const 55) (i32.rem_u (i32.div_u (local.get $ms) (i32.const 6)) (i32.const 460)))
      (i32.const 728) (i32.const 30) (i32.const 6) (i32.const 1))))
