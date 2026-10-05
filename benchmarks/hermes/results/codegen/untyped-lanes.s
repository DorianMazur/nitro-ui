	.build_version macos, 27, 0	sdk_version 27, 0
	.section	__TEXT,__literal8,8byte_literals
	.p2align	3, 0x0                          ; -- Begin function sh_export_nitro_react_lanes
lCPI0_0:
	.long	6                               ; 0x6
	.long	1                               ; 0x1
	.section	__TEXT,__text,regular,pure_instructions
	.globl	_sh_export_nitro_react_lanes
	.p2align	2
_sh_export_nitro_react_lanes:           ; @sh_export_nitro_react_lanes
	.cfi_startproc
; %bb.0:
	stp	x20, x19, [sp, #-32]!           ; 16-byte Folded Spill
	stp	x29, x30, [sp, #16]             ; 16-byte Folded Spill
	add	x29, sp, #16
	.cfi_def_cfa w29, 16
	.cfi_offset w30, -8
	.cfi_offset w29, -16
	.cfi_offset w19, -24
	.cfi_offset w20, -32
	mov	w19, #1                         ; =0x1
	mov	w0, #272                        ; =0x110
	mov	w1, #1                          ; =0x1
	bl	_calloc
Lloh0:
	adrp	x8, _unit_index@PAGE
Lloh1:
	add	x8, x8, _unit_index@PAGEOFF
	str	x8, [x0]
Lloh2:
	adrp	x8, lCPI0_0@PAGE
Lloh3:
	ldr	d0, [x8, lCPI0_0@PAGEOFF]
	add	x8, x0, #200
	stur	d0, [x0, #12]
	add	x9, x0, #224
	add	x10, x0, #240
	str	w19, [x0, #20]
Lloh4:
	adrp	x11, _s_ascii_pool@PAGE
Lloh5:
	add	x11, x11, _s_ascii_pool@PAGEOFF
Lloh6:
	adrp	x12, _s_u16_pool@PAGE
Lloh7:
	add	x12, x12, _s_u16_pool@PAGEOFF
	stp	x11, x12, [x0, #32]
	add	x11, x0, #264
Lloh8:
	adrp	x12, _s_strings@PAGE
Lloh9:
	add	x12, x12, _s_strings@PAGEOFF
	stp	x12, x8, [x0, #48]
	stp	x9, x10, [x0, #64]
Lloh10:
	adrp	x8, __MergedGlobals@PAGE
Lloh11:
	add	x8, x8, __MergedGlobals@PAGEOFF
	add	x9, x8, #1
	stp	x11, x9, [x0, #80]
	mov	w9, #5                          ; =0x5
	str	w9, [x0, #96]
	str	x8, [x0, #104]
	str	w19, [x0, #112]
Lloh12:
	adrp	x9, _s_obj_shape_table@PAGE
Lloh13:
	add	x9, x9, _s_obj_shape_table@PAGEOFF
	str	x9, [x0, #120]
	str	w19, [x0, #128]
Lloh14:
	adrp	x9, _s_source_locations@PAGE
Lloh15:
	add	x9, x9, _s_source_locations@PAGEOFF
	str	x11, [x0, #136]
	str	x9, [x0, #152]
	str	w19, [x0, #160]
Lloh16:
	adrp	x9, __0_global@PAGE
Lloh17:
	add	x9, x9, __0_global@PAGEOFF
	add	x8, x8, #8
	stp	x9, x8, [x0, #168]
Lloh18:
	adrp	x8, l_.str@PAGE
Lloh19:
	add	x8, x8, l_.str@PAGEOFF
	str	x8, [x0, #184]
	ldp	x29, x30, [sp, #16]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp], #32             ; 16-byte Folded Reload
	ret
	.loh AdrpAdd	Lloh18, Lloh19
	.loh AdrpAdd	Lloh16, Lloh17
	.loh AdrpAdd	Lloh14, Lloh15
	.loh AdrpAdd	Lloh12, Lloh13
	.loh AdrpAdd	Lloh10, Lloh11
	.loh AdrpAdd	Lloh8, Lloh9
	.loh AdrpAdd	Lloh6, Lloh7
	.loh AdrpAdd	Lloh4, Lloh5
	.loh AdrpLdr	Lloh2, Lloh3
	.loh AdrpAdd	Lloh0, Lloh1
	.cfi_endproc
                                        ; -- End function
	.p2align	2                               ; -- Begin function _0_global
__0_global:                             ; @_0_global
	.cfi_startproc
; %bb.0:
	sub	sp, sp, #128
	stp	x24, x23, [sp, #64]             ; 16-byte Folded Spill
	stp	x22, x21, [sp, #80]             ; 16-byte Folded Spill
	stp	x20, x19, [sp, #96]             ; 16-byte Folded Spill
	stp	x29, x30, [sp, #112]            ; 16-byte Folded Spill
	add	x29, sp, #112
	.cfi_def_cfa w29, 16
	.cfi_offset w30, -8
	.cfi_offset w29, -16
	.cfi_offset w19, -24
	.cfi_offset w20, -32
	.cfi_offset w21, -40
	.cfi_offset w22, -48
	.cfi_offset w23, -56
	.cfi_offset w24, -64
	mov	x19, x0
	bl	__sh_model_s22_p8_rel
	mov	x0, x19
	bl	__sh_check_native_stack_overflow
	ldr	x22, [x19, #80]
	ldr	x8, [x19, #96]
	sub	x8, x8, x22
	lsr	x8, x8, #3
	cmp	w8, #32
	b.ls	LBB1_2
; %bb.1:
	add	x8, x22, #8
	str	x8, [x19, #80]
	str	xzr, [x22]
	ldp	x8, x9, [x19, #112]
	str	x8, [sp, #8]
	add	x23, sp, #8
	stp	x22, x23, [x19, #104]
	mov	w8, #3                          ; =0x3
	str	w8, [sp, #16]
	mov	x8, #-1688849860263936          ; =0xfffa000000000000
	dup.2d	v0, x8
Lloh20:
	adrp	x8, _unit_index@PAGE
Lloh21:
	ldr	w8, [x8, _unit_index@PAGEOFF]
	add	x8, x19, x8, lsl #3
	ldr	x20, [x8, #8]
	stur	q0, [sp, #48]
	str	x9, [sp, #40]
	ldr	w2, [x20, #212]
	add	x1, x23, #32
	add	x3, x20, #240
	mov	x0, x19
	bl	__sh_ljs_try_get_by_id_rjs
	str	x0, [sp, #48]
	mov	x0, x19
	mov	x1, x20
	mov	w2, #0                          ; =0x0
	mov	w3, #0                          ; =0x0
	bl	__sh_ljs_new_object_with_buffer
	str	x0, [sp, #40]
Lloh22:
	adrp	x2, __1_getHighestPriorityLanes@PAGE
Lloh23:
	add	x2, x2, __1_getHighestPriorityLanes@PAGEOFF
Lloh24:
	adrp	x21, __MergedGlobals@PAGE+20
Lloh25:
	add	x21, x21, __MergedGlobals@PAGEOFF+20
	mov	x0, x19
	mov	x1, #0                          ; =0x0
	mov	x3, x21
	mov	x4, x20
	bl	__sh_ljs_create_closure
	str	x0, [sp, #56]
	add	x1, x23, #32
	add	x3, x23, #48
	mov	x0, x19
	mov	w2, #0                          ; =0x0
	bl	__sh_prstore_direct_object
Lloh26:
	adrp	x2, __2_lanesToEventPriority@PAGE
Lloh27:
	add	x2, x2, __2_lanesToEventPriority@PAGEOFF
	add	x3, x21, #12
	mov	x0, x19
	mov	x1, #0                          ; =0x0
	mov	x4, x20
	bl	__sh_ljs_create_closure
	str	x0, [sp, #56]
	add	x1, x23, #32
	add	x3, x23, #48
	mov	x0, x19
	mov	w2, #1                          ; =0x1
	bl	__sh_prstore_direct_object
	ldr	w3, [x20, #216]
	add	x2, x23, #40
	add	x4, x23, #32
	add	x5, x20, #224
	mov	x0, x19
	mov	x1, x20
	bl	__sh_ljs_put_by_id_strict_rjs
	ldr	x8, [sp, #8]
	str	x8, [x19, #112]
	str	x22, [x19, #80]
	ldur	x8, [x22, #-8]
	str	x8, [x19, #104]
	mov	x0, #-1688849860263936          ; =0xfffa000000000000
	ldp	x29, x30, [sp, #112]            ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #96]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #80]             ; 16-byte Folded Reload
	ldp	x24, x23, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #128
	ret
LBB1_2:
	mov	x0, x19
	bl	__sh_throw_register_stack_overflow
	brk	#0x1
	.loh AdrpAdd	Lloh26, Lloh27
	.loh AdrpAdd	Lloh24, Lloh25
	.loh AdrpAdd	Lloh22, Lloh23
	.loh AdrpLdr	Lloh20, Lloh21
	.cfi_endproc
                                        ; -- End function
	.p2align	2                               ; -- Begin function _1_getHighestPriorityLanes
__1_getHighestPriorityLanes:            ; @_1_getHighestPriorityLanes
	.cfi_startproc
; %bb.0:
	sub	sp, sp, #112
	stp	x22, x21, [sp, #64]             ; 16-byte Folded Spill
	stp	x20, x19, [sp, #80]             ; 16-byte Folded Spill
	stp	x29, x30, [sp, #96]             ; 16-byte Folded Spill
	add	x29, sp, #96
	.cfi_def_cfa w29, 16
	.cfi_offset w30, -8
	.cfi_offset w29, -16
	.cfi_offset w19, -24
	.cfi_offset w20, -32
	.cfi_offset w21, -40
	.cfi_offset w22, -48
	mov	x19, x0
	bl	__sh_check_native_stack_overflow
	ldr	x20, [x19, #80]
	ldr	x8, [x19, #96]
	sub	x8, x8, x20
	lsr	x8, x8, #3
	cmp	w8, #32
	b.ls	LBB2_57
; %bb.1:
	add	x8, x20, #8
	str	x8, [x19, #80]
	str	xzr, [x20]
	ldr	x8, [x19, #112]
	str	x8, [sp, #16]
	add	x21, sp, #16
	stp	x20, x21, [x19, #104]
	mov	w8, #2                          ; =0x2
	str	w8, [sp, #24]
	mov	x8, #-1688849860263936          ; =0xfffa000000000000
	str	x8, [sp, #48]
	str	x8, [sp]
	ldur	w9, [x20, #-40]
	cbz	w9, LBB2_5
; %bb.2:
	ldur	x8, [x20, #-72]
	str	x8, [sp, #56]
	mov	x9, #4631107791820423168        ; =0x4045000000000000
	str	x9, [sp, #8]
	fmov	d0, x8
	fcmp	d0, d0
	b.vs	LBB2_6
; %bb.3:
	fjcvtzs	w8, d0
	fmov	d0, x9
	fjcvtzs	w9, d0
	and	w8, w9, w8
	scvtf	d0, w8
	fmov	x0, d0
	str	x0, [sp, #8]
	tst	x0, #0x7fffffffffffffff
	b.eq	LBB2_7
LBB2_4:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_5:
	str	x8, [sp, #56]
	mov	x8, #4631107791820423168        ; =0x4045000000000000
	str	x8, [sp, #8]
LBB2_6:
	add	x1, x21, #40
	add	x2, sp, #8
	mov	x0, x19
	bl	__sh_ljs_bit_and_rjs
	str	x0, [sp, #8]
	tst	x0, #0x7fffffffffffffff
	b.ne	LBB2_4
LBB2_7:
	add	x1, x21, #40
	mov	x0, x19
	bl	__sh_ljs_minus_rjs
	str	x0, [sp, #48]
	ldr	d0, [sp, #56]
	fcmp	d0, d0
	b.vs	LBB2_12
; %bb.8:
	fmov	d1, x0
	fcmp	d1, d1
	b.vs	LBB2_12
; %bb.9:
	fjcvtzs	w8, d0
	fjcvtzs	w9, d1
	and	w8, w9, w8
	scvtf	d0, w8
	fmov	x1, d0
	str	x1, [sp, #48]
	mov	x0, #4607182418800017408        ; =0x3ff0000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_13
LBB2_10:
	ldr	x1, [sp, #48]
	mov	x0, #4611686018427387904        ; =0x4000000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_14
; %bb.11:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4611686018427387904        ; =0x4000000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_12:
	add	x1, x21, #40
	add	x2, x21, #32
	mov	x0, x19
	bl	__sh_ljs_bit_and_rjs
	mov	x1, x0
	str	x0, [sp, #48]
	mov	x0, #4607182418800017408        ; =0x3ff0000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_10
LBB2_13:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4607182418800017408        ; =0x3ff0000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_14:
	ldr	x1, [sp, #48]
	mov	x0, #4616189618054758400        ; =0x4010000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_16
; %bb.15:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4616189618054758400        ; =0x4010000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_16:
	ldr	x1, [sp, #48]
	mov	x0, #4620693217682128896        ; =0x4020000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_18
; %bb.17:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4620693217682128896        ; =0x4020000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_18:
	ldr	x1, [sp, #48]
	mov	x0, #4625196817309499392        ; =0x4030000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_20
; %bb.19:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4625196817309499392        ; =0x4030000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_20:
	ldr	x1, [sp, #48]
	mov	x0, #4629700416936869888        ; =0x4040000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_22
; %bb.21:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4629700416936869888        ; =0x4040000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_22:
	ldr	x1, [sp, #48]
	mov	x0, #4634204016564240384        ; =0x4050000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_24
; %bb.23:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4634204016564240384        ; =0x4050000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_24:
	ldr	x1, [sp, #48]
	mov	x0, #4638707616191610880        ; =0x4060000000000000
	bl	__sh_ljs_strict_equal
	cmp	w0, #0
	mov	x8, #-1407374883553280          ; =0xfffb000000000000
	mov	x9, #70368744177664             ; =0x400000000000
	movk	x9, #65531, lsl #48
	csel	x8, x9, x8, ne
	str	x8, [sp]
	tbnz	x8, #46, LBB2_37
; %bb.25:
	ldr	x1, [sp, #48]
	mov	x0, #4643211215818981376        ; =0x4070000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.26:
	ldr	x1, [sp, #48]
	mov	x0, #4647714815446351872        ; =0x4080000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.27:
	ldr	x1, [sp, #48]
	mov	x0, #4652218415073722368        ; =0x4090000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.28:
	ldr	x1, [sp, #48]
	mov	x0, #4656722014701092864        ; =0x40a0000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.29:
	mov	x8, #4661225614328463360        ; =0x40b0000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4661225614328463360        ; =0x40b0000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.30:
	ldr	x1, [sp, #48]
	mov	x0, #4665729213955833856        ; =0x40c0000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.31:
	ldr	x1, [sp, #48]
	mov	x0, #4670232813583204352        ; =0x40d0000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.32:
	ldr	x1, [sp, #48]
	mov	x0, #4674736413210574848        ; =0x40e0000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.33:
	ldr	x1, [sp, #48]
	mov	x0, #4679240012837945344        ; =0x40f0000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_35
; %bb.34:
	ldr	x1, [sp, #48]
	mov	x0, #4683743612465315840        ; =0x4100000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_38
LBB2_35:
	add	x1, x21, #40
	mov	x0, x19
	bl	__sh_ljs_minus_rjs
	str	x0, [sp, #48]
	add	x1, x21, #40
	add	x2, x21, #32
LBB2_36:
	mov	x0, x19
	bl	__sh_ljs_bit_and_rjs_inline
	b	LBB2_4
LBB2_37:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4638707616191610880        ; =0x4060000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_38:
	ldr	x1, [sp, #48]
	mov	x0, #4688247212092686336        ; =0x4110000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_42
; %bb.39:
	mov	x8, #4692750811720056832        ; =0x4120000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4692750811720056832        ; =0x4120000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_42
; %bb.40:
	mov	x8, #4697254411347427328        ; =0x4130000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4697254411347427328        ; =0x4130000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_42
; %bb.41:
	mov	x8, #4701758010974797824        ; =0x4140000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4701758010974797824        ; =0x4140000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_44
LBB2_42:
	mov	x8, #4705698660648747008        ; =0x414e000000000000
LBB2_43:
	str	x8, [sp]
	add	x1, x21, #40
	mov	x2, sp
	b	LBB2_36
LBB2_44:
	mov	x8, #4706261610602168320        ; =0x4150000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4706261610602168320        ; =0x4150000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_48
; %bb.45:
	mov	x8, #4710765210229538816        ; =0x4160000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4710765210229538816        ; =0x4160000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_48
; %bb.46:
	mov	x8, #4715268809856909312        ; =0x4170000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4715268809856909312        ; =0x4170000000000000
	bl	__sh_ljs_strict_equal
	tbnz	w0, #0, LBB2_48
; %bb.47:
	mov	x8, #4719772409484279808        ; =0x4180000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4719772409484279808        ; =0x4180000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_49
LBB2_48:
	mov	x8, #4723713059158228992        ; =0x418e000000000000
	b	LBB2_43
LBB2_49:
	mov	x8, #4724276009111650304        ; =0x4190000000000000
	str	x8, [sp]
	ldr	x1, [sp, #48]
	mov	x0, #4724276009111650304        ; =0x4190000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_51
; %bb.50:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	ldr	x0, [sp]
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_51:
	ldr	x1, [sp, #48]
	mov	x0, #4728779608739020800        ; =0x41a0000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_53
; %bb.52:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4728779608739020800        ; =0x41a0000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_53:
	ldr	x1, [sp, #48]
	mov	x0, #4733283208366391296        ; =0x41b0000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_55
; %bb.54:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4733283208366391296        ; =0x41b0000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_55:
	ldr	x1, [sp, #48]
	mov	x0, #4737786807993761792        ; =0x41c0000000000000
	bl	__sh_ljs_strict_equal
	tbz	w0, #0, LBB2_58
; %bb.56:
	ldr	x8, [sp, #16]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	mov	x0, #4737786807993761792        ; =0x41c0000000000000
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
LBB2_57:
	mov	x0, x19
	bl	__sh_throw_register_stack_overflow
	brk	#0x1
LBB2_58:
	ldr	x1, [sp, #48]
	mov	x0, #4742290407621132288        ; =0x41d0000000000000
	bl	__sh_ljs_strict_equal
	ldr	x8, [sp, #16]
	ldr	x9, [sp, #56]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	cmp	w0, #0
	csel	x0, xzr, x9, ne
	ldp	x29, x30, [sp, #96]             ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #80]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #64]             ; 16-byte Folded Reload
	add	sp, sp, #112
	ret
	.cfi_endproc
                                        ; -- End function
	.p2align	2                               ; -- Begin function _2_lanesToEventPriority
__2_lanesToEventPriority:               ; @_2_lanesToEventPriority
	.cfi_startproc
; %bb.0:
	sub	sp, sp, #128
	stp	x22, x21, [sp, #80]             ; 16-byte Folded Spill
	stp	x20, x19, [sp, #96]             ; 16-byte Folded Spill
	stp	x29, x30, [sp, #112]            ; 16-byte Folded Spill
	add	x29, sp, #112
	.cfi_def_cfa w29, 16
	.cfi_offset w30, -8
	.cfi_offset w29, -16
	.cfi_offset w19, -24
	.cfi_offset w20, -32
	.cfi_offset w21, -40
	.cfi_offset w22, -48
	mov	x19, x0
	bl	__sh_check_native_stack_overflow
	ldr	x20, [x19, #80]
	ldr	x8, [x19, #96]
	sub	x8, x8, x20
	lsr	x8, x8, #3
	cmp	w8, #32
	b.ls	LBB3_17
; %bb.1:
	add	x8, x20, #8
	str	x8, [x19, #80]
	str	xzr, [x20]
	ldr	x8, [x19, #112]
	str	x8, [sp, #24]
	add	x21, sp, #24
	stp	x20, x21, [x19, #104]
	mov	w8, #2                          ; =0x2
	str	w8, [sp, #32]
	mov	x8, #-1688849860263936          ; =0xfffa000000000000
	str	x8, [sp, #56]
	str	x8, [sp, #8]
	ldur	w9, [x20, #-40]
	cbz	w9, LBB3_3
; %bb.2:
	ldur	x8, [x20, #-72]
LBB3_3:
	str	x8, [sp, #64]
	add	x1, x21, #40
	mov	x0, x19
	bl	__sh_ljs_minus_rjs
	str	x0, [sp, #56]
	ldr	d0, [sp, #64]
	fmov	d1, x0
	fcmp	d0, d0
	fccmp	d1, d1, #1, vc
	b.vc	LBB3_5
; %bb.4:
	add	x1, x21, #40
	add	x2, x21, #32
	mov	x0, x19
	bl	__sh_ljs_bit_and_rjs
	b	LBB3_6
LBB3_5:
	fjcvtzs	w8, d0
	fjcvtzs	w9, d1
	and	w8, w9, w8
	scvtf	d0, w8
	fmov	x0, d0
LBB3_6:
	str	x0, [sp, #56]
	mov	x8, #4611686018427387904        ; =0x4000000000000000
	stur	x8, [x29, #-40]
	fmov	d0, x0
	fcmp	d0, d0
	b.vs	LBB3_14
; %bb.7:
	fmov	d1, #2.00000000
	fcmp	d0, d1
	cset	w8, gt
	mov	x0, #4611686018427387904        ; =0x4000000000000000
	stur	x0, [x29, #-40]
	cbz	w8, LBB3_13
LBB3_8:
	mov	x8, #4620693217682128896        ; =0x4020000000000000
	str	x8, [sp, #16]
	ldr	d0, [sp, #56]
	fcmp	d0, d0
	b.vs	LBB3_15
; %bb.9:
	fmov	d1, #8.00000000
	fcmp	d0, d1
	cset	w8, gt
	mov	x0, #4620693217682128896        ; =0x4020000000000000
	str	x0, [sp, #16]
	cbz	w8, LBB3_13
LBB3_10:
	mov	x8, #281474909601792            ; =0xfffffc000000
	movk	x8, #16799, lsl #48
	str	x8, [sp, #8]
	ldr	d0, [sp, #56]
	fcmp	d0, d0
	b.vs	LBB3_16
; %bb.11:
	fjcvtzs	w8, d0
	mov	x9, #281474909601792            ; =0xfffffc000000
	movk	x9, #16799, lsl #48
	fmov	d0, x9
	fjcvtzs	w9, d0
	and	w8, w9, w8
	scvtf	d0, w8
LBB3_12:
	fcmp	d0, #0.0
	mov	x8, #4733283208366391296        ; =0x41b0000000000000
	mov	x9, #4629700416936869888        ; =0x4040000000000000
	csel	x0, x9, x8, ne
LBB3_13:
	ldr	x8, [sp, #24]
	str	x8, [x19, #112]
	str	x20, [x19, #80]
	ldur	x8, [x20, #-8]
	str	x8, [x19, #104]
	ldp	x29, x30, [sp, #112]            ; 16-byte Folded Reload
	ldp	x20, x19, [sp, #96]             ; 16-byte Folded Reload
	ldp	x22, x21, [sp, #80]             ; 16-byte Folded Reload
	add	sp, sp, #128
	ret
LBB3_14:
	sub	x1, x29, #40
	add	x2, x21, #32
	mov	x0, x19
	bl	__sh_ljs_less_rjs
	mov	x8, x0
	mov	x0, #4611686018427387904        ; =0x4000000000000000
	stur	x0, [x29, #-40]
	cbnz	w8, LBB3_8
	b	LBB3_13
LBB3_15:
	add	x1, sp, #16
	add	x2, x21, #32
	mov	x0, x19
	bl	__sh_ljs_less_rjs
	mov	x8, x0
	mov	x0, #4620693217682128896        ; =0x4020000000000000
	str	x0, [sp, #16]
	cbnz	w8, LBB3_10
	b	LBB3_13
LBB3_16:
	add	x1, x21, #32
	add	x2, sp, #8
	mov	x0, x19
	bl	__sh_ljs_bit_and_rjs
	fmov	d0, x0
	b	LBB3_12
LBB3_17:
	mov	x0, x19
	bl	__sh_throw_register_stack_overflow
	brk	#0x1
	.cfi_endproc
                                        ; -- End function
	.p2align	2                               ; -- Begin function _sh_ljs_bit_and_rjs_inline
__sh_ljs_bit_and_rjs_inline:            ; @_sh_ljs_bit_and_rjs_inline
	.cfi_startproc
; %bb.0:
	ldr	d0, [x1]
	fcmp	d0, d0
	b.vs	LBB4_3
; %bb.1:
	ldr	d1, [x2]
	fcmp	d1, d1
	b.vs	LBB4_3
; %bb.2:
	fjcvtzs	w8, d0
	fjcvtzs	w9, d1
	and	w8, w9, w8
	scvtf	d0, w8
	fmov	x0, d0
	ret
LBB4_3:
	b	__sh_ljs_bit_and_rjs
	.cfi_endproc
                                        ; -- End function
.zerofill __DATA,__bss,_unit_index,4,2  ; @unit_index
	.section	__TEXT,__const
_s_ascii_pool:                          ; @s_ascii_pool
	.asciz	"getHighestPriorityLanes\000lanesToEventPriority\000\000globalThis\000__nitroReactLanes\000global"

	.p2align	1, 0x0                          ; @s_u16_pool
_s_u16_pool:
	.byte	0

	.p2align	2, 0x0                          ; @s_strings
_s_strings:
	.long	0                               ; 0x0
	.long	23                              ; 0x17
	.long	3890473421                      ; 0xe7e3e9cd
	.long	24                              ; 0x18
	.long	20                              ; 0x14
	.long	1339869510                      ; 0x4fdcc946
	.long	45                              ; 0x2d
	.long	0                               ; 0x0
	.long	0                               ; 0x0
	.long	46                              ; 0x2e
	.long	10                              ; 0xa
	.long	4077459857                      ; 0xf3091991
	.long	57                              ; 0x39
	.long	17                              ; 0x11
	.long	1829524389                      ; 0x6d0c53a5
	.long	75                              ; 0x4b
	.long	6                               ; 0x6
	.long	615793799                       ; 0x24b44487

	.p2align	2, 0x0                          ; @s_obj_shape_table
_s_obj_shape_table:
	.long	0                               ; 0x0
	.long	2                               ; 0x2

	.p2align	2, 0x0                          ; @s_source_locations
_s_source_locations:
	.long	2                               ; 0x2
	.long	0                               ; 0x0
	.long	0                               ; 0x0

	.section	__TEXT,__cstring,cstring_literals
l_.str:                                 ; @.str
	.asciz	"sh_compiled"

	.section	__DATA,__data
	.p2align	2, 0x0                          ; @_MergedGlobals
__MergedGlobals:
	.byte	2
	.asciz	"R\000\000\001"
	.space	2
	.long	5                               ; 0x5
	.long	0                               ; 0x0
	.byte	8                               ; 0x8
	.space	3
	.long	0                               ; 0x0
	.long	1                               ; 0x1
	.byte	8                               ; 0x8
	.space	3
	.long	1                               ; 0x1
	.long	1                               ; 0x1
	.byte	8                               ; 0x8
	.space	3

.subsections_via_symbols
