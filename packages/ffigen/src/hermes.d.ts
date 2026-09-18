// For checking generated native.ts only. Hermes supplies these types itself.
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
