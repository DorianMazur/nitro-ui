/**
 * shermes only works properly with flow typed files, however, we want to consume the binding JS code
 * as properly typed TypeScript definitions.
 * This provides definitions currently missing in shermes.
 */
type c_char = number;
type c_schar = number;
type c_uchar = number;
type c_short = number;
type c_ushort = number;
type c_int = number;
type c_uint = number;
type c_long = number;
type c_ulong = number;
type c_longlong = number;
type c_ulonglong = number;
type c_float = number;
type c_double = number;
type c_bool = number;
type c_i32 = number;
declare const nativePointer: unique symbol;
type c_ptr = { readonly [nativePointer]: true };

declare const $SHBuiltin: {
  extern_c<T extends (...args: any[]) => any>(
    options: { include: string },
    signature: T,
  ): T;
};

declare var yoga: {
  YGNodeNew: () => c_ptr;
  YGNodeFreeRecursive: (_node: c_ptr) => void;
  YGNodeInsertChild: (_node: c_ptr, _child: c_ptr, _index: number) => void;
  YGNodeGetChildCount: (_node: c_ptr) => number;
  YGNodeStyleSetWidth: (_node: c_ptr, _width: number) => void;
  YGNodeStyleSetHeight: (_node: c_ptr, _height: number) => void;
  YGNodeStyleSetFlexDirection: (_node: c_ptr, _flexDirection: number) => void;
  YGNodeCalculateLayout: (_node: c_ptr, _availableWidth: number, _availableHeight: number, _ownerDirection: number) => void;
  YGNodeLayoutGetWidth: (_node: c_ptr) => number;
  YGNodeLayoutGetHeight: (_node: c_ptr) => number;
  YGNodeLayoutGetLeft: (_node: c_ptr) => number;
  YGNodeLayoutGetTop: (_node: c_ptr) => number;
  YGNodeSetIsReferenceBaseline: (_node: c_ptr, _isReferenceBaseline: boolean) => void;
  YGNodeIsReferenceBaseline: (_node: c_ptr) => boolean;
  YGFlexDirectionColumn: number;
  YGFlexDirectionColumnReverse: number;
  YGFlexDirectionRow: number;
  YGFlexDirectionRowReverse: number;
  YGDirectionInherit: number;
  YGDirectionLTR: number;
  YGDirectionRTL: number;
};
