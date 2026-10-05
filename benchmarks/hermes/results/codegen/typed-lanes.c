// Generated React lane experiment; see React-LICENSE.
#ifdef NDEBUG

#include "hermes/VM/static_h.h"

#include <stdlib.h>


static uint32_t unit_index;
static inline SHSymbolID* get_symbols(SHUnit *);
static inline SHWritePropertyCacheEntry* get_write_prop_cache(SHUnit *);
static inline SHReadPropertyCacheEntry* get_read_prop_cache(SHUnit *);
static inline SHPrivateNameCacheEntry* get_private_name_cache(SHUnit *);
static const SHSrcLoc s_source_locations[];
static SHNativeFuncInfo s_function_info_table[];
static SHLegacyValue _0_global(SHRuntime *shr);
static SHLegacyValue _1_getHighestPriorityLanes(SHRuntime *shr);
static SHLegacyValue _2_lanesToEventPriority(SHRuntime *shr);
// react-lanes.js:7:1
static SHLegacyValue _0_global(SHRuntime *shr) {
  _SH_MODEL();
  struct {
    SHLocals head;
    SHLegacyValue t0;
    SHLegacyValue t1;
    SHLegacyValue t2;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =3;
  SHUnit *shUnit = shr->units[unit_index];
  locals.t0 = _sh_ljs_undefined();
  locals.t1 = _sh_ljs_undefined();
  locals.t2 = _sh_ljs_undefined();
  SHLegacyValue np0 = _sh_ljs_undefined();

L0:
  ;
  locals.t0 = _sh_ljs_get_global_object(shr);
  locals.t1 = _sh_ljs_try_get_by_id_rjs(shr,&locals.t0, get_symbols(shUnit)[3] /*globalThis*/, get_read_prop_cache(shUnit) + 0);
  locals.t0 = _sh_ljs_new_object_with_buffer(shr, shUnit, 0, 0);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _1_getHighestPriorityLanes, &s_function_info_table[1], shUnit);
  _sh_prstore_object(shr, &locals.t0, 0, &locals.t2);
  locals.t2 = _sh_ljs_create_closure(shr, NULL, _2_lanesToEventPriority, &s_function_info_table[2], shUnit);
  _sh_prstore_object(shr, &locals.t0, 1, &locals.t2);
  _sh_ljs_put_by_id_strict_rjs(shr, shUnit, &locals.t1, get_symbols(shUnit)[4] /*__nitroReactLanes*/, &locals.t0, get_write_prop_cache(shUnit) + 0);
  np0 = _sh_ljs_undefined();
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// react-lanes.js:9:3
static SHLegacyValue _1_getHighestPriorityLanes(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();
  SHLegacyValue np1 = _sh_ljs_undefined();
  SHLegacyValue np2 = _sh_ljs_undefined();
  SHLegacyValue np3 = _sh_ljs_undefined();
  SHLegacyValue np4 = _sh_ljs_undefined();
  SHLegacyValue np5 = _sh_ljs_undefined();
  SHLegacyValue np6 = _sh_ljs_undefined();
  SHLegacyValue np7 = _sh_ljs_undefined();
  SHLegacyValue np8 = _sh_ljs_undefined();
  SHLegacyValue np9 = _sh_ljs_undefined();
  SHLegacyValue np10 = _sh_ljs_undefined();
  SHLegacyValue np11 = _sh_ljs_undefined();
  SHLegacyValue np12 = _sh_ljs_undefined();
  SHLegacyValue np13 = _sh_ljs_undefined();
  SHLegacyValue np14 = _sh_ljs_undefined();
  SHLegacyValue np15 = _sh_ljs_undefined();
  SHLegacyValue np16 = _sh_ljs_undefined();

L0:
  ;
  np11 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_double(42);
  np0 = _sh_ljs_bit_and_rjs_inline(shr, &np11, &np0);
  np15 = _sh_ljs_double(0);
  np1 = _sh_ljs_bool(_sh_ljs_get_double(np15) != _sh_ljs_get_double(np0));
  if(_sh_ljs_get_bool(np1)) goto L50;
  goto L1;

L1:
  ;
  goto L2;
L2:
  ;
  np1 = _sh_ljs_double(-_sh_ljs_get_double(np11));
  np9 = _sh_ljs_bit_and_rjs_inline(shr, &np11, &np1);
  np1 = _sh_ljs_double(1);
  np2 = _sh_ljs_bool(_sh_ljs_get_double(np1) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np2)) goto L49;
  goto L3;

L3:
  ;
  np2 = _sh_ljs_double(2);
  np3 = _sh_ljs_bool(_sh_ljs_get_double(np2) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np3)) goto L48;
  goto L4;

L4:
  ;
  np3 = _sh_ljs_double(4);
  np4 = _sh_ljs_bool(_sh_ljs_get_double(np3) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np4)) goto L47;
  goto L5;

L5:
  ;
  np4 = _sh_ljs_double(8);
  np5 = _sh_ljs_bool(_sh_ljs_get_double(np4) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np5)) goto L46;
  goto L6;

L6:
  ;
  np5 = _sh_ljs_double(16);
  np6 = _sh_ljs_bool(_sh_ljs_get_double(np5) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np6)) goto L45;
  goto L7;

L7:
  ;
  np6 = _sh_ljs_double(32);
  np7 = _sh_ljs_bool(_sh_ljs_get_double(np6) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np7)) goto L44;
  goto L8;

L8:
  ;
  np7 = _sh_ljs_double(64);
  np8 = _sh_ljs_bool(_sh_ljs_get_double(np7) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np8)) goto L43;
  goto L9;

L9:
  ;
  np8 = _sh_ljs_double(128);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np8) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L42;
  goto L10;

L10:
  ;
  np10 = _sh_ljs_double(256);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L11;

L11:
  ;
  np10 = _sh_ljs_double(512);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L12;

L12:
  ;
  np10 = _sh_ljs_double(1024);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L13;

L13:
  ;
  np10 = _sh_ljs_double(2048);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L14;

L14:
  ;
  np10 = _sh_ljs_double(4096);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L15;

L15:
  ;
  np10 = _sh_ljs_double(8192);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L16;

L16:
  ;
  np10 = _sh_ljs_double(16384);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L17;

L17:
  ;
  np10 = _sh_ljs_double(32768);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L18;

L18:
  ;
  np10 = _sh_ljs_double(65536);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L19;

L19:
  ;
  np10 = _sh_ljs_double(131072);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L41;
  goto L20;

L20:
  ;
  np10 = _sh_ljs_double(262144);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L40;
  goto L21;

L21:
  ;
  np10 = _sh_ljs_double(524288);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L40;
  goto L22;

L22:
  ;
  np10 = _sh_ljs_double(1048576);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L40;
  goto L23;

L23:
  ;
  np10 = _sh_ljs_double(2097152);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L40;
  goto L24;

L24:
  ;
  np10 = _sh_ljs_double(4194304);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L39;
  goto L25;

L25:
  ;
  np10 = _sh_ljs_double(8388608);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L39;
  goto L26;

L26:
  ;
  np10 = _sh_ljs_double(16777216);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L39;
  goto L27;

L27:
  ;
  np10 = _sh_ljs_double(33554432);
  np10 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np10)) goto L39;
  goto L28;

L28:
  ;
  np10 = _sh_ljs_double(67108864);
  np12 = _sh_ljs_bool(_sh_ljs_get_double(np10) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np12)) goto L38;
  goto L29;

L29:
  ;
  np12 = _sh_ljs_double(134217728);
  np13 = _sh_ljs_bool(_sh_ljs_get_double(np12) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np13)) goto L37;
  goto L30;

L30:
  ;
  np13 = _sh_ljs_double(268435456);
  np14 = _sh_ljs_bool(_sh_ljs_get_double(np13) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np14)) goto L36;
  goto L31;

L31:
  ;
  np14 = _sh_ljs_double(536870912);
  np16 = _sh_ljs_bool(_sh_ljs_get_double(np14) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np16)) goto L35;
  goto L32;

L32:
  ;
  np16 = _sh_ljs_double(1073741824);
  np16 = _sh_ljs_bool(_sh_ljs_get_double(np16) == _sh_ljs_get_double(np9));
  if(_sh_ljs_get_bool(np16)) goto L34;
  goto L33;

L33:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np11;

L34:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np15;

L35:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np14;

L36:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np13;

L37:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np12;

L38:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np10;

L39:
  ;
  np10 = _sh_ljs_double(62914560);
  np10 = _sh_ljs_bit_and_rjs_inline(shr, &np11, &np10);
  _sh_leave(shr, &locals.head, frame);
  return np10;

L40:
  ;
  np10 = _sh_ljs_double(3932160);
  np10 = _sh_ljs_bit_and_rjs_inline(shr, &np11, &np10);
  _sh_leave(shr, &locals.head, frame);
  return np10;

L41:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np9;

L42:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np8;

L43:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np7;

L44:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np6;

L45:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np5;

L46:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np4;

L47:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np3;

L48:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np2;

L49:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np1;

L50:
  ;
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
// react-lanes.js:64:3
static SHLegacyValue _2_lanesToEventPriority(SHRuntime *shr) {
  struct {
    SHLocals head;
  } locals;
  _sh_check_native_stack_overflow(shr);
  SHLegacyValue *frame = _sh_enter(shr, &locals.head, 1);
  locals.head.count =0;
  SHUnit *shUnit = shr->units[unit_index];
  SHLegacyValue np0 = _sh_ljs_undefined();
  SHLegacyValue np1 = _sh_ljs_undefined();
  SHLegacyValue np2 = _sh_ljs_undefined();
  SHLegacyValue np3 = _sh_ljs_undefined();
  SHLegacyValue np4 = _sh_ljs_undefined();
  SHLegacyValue np5 = _sh_ljs_undefined();

L0:
  ;
  np1 = _sh_ljs_param(frame, 1);
  np0 = _sh_ljs_double(-_sh_ljs_get_double(np1));
  np5 = _sh_ljs_bit_and_rjs_inline(shr, &np1, &np0);
  np0 = _sh_ljs_double(2);
  np1 = _sh_ljs_bool(_sh_ljs_get_double(np0) < _sh_ljs_get_double(np5));
  np0 = _sh_ljs_double(2);
  if(_sh_ljs_get_bool(np1)) goto L1;
  goto L6;

L1:
  ;
  np1 = _sh_ljs_double(8);
  np2 = _sh_ljs_bool(_sh_ljs_get_double(np1) < _sh_ljs_get_double(np5));
  np1 = _sh_ljs_double(8);
  if(_sh_ljs_get_bool(np2)) goto L2;
  goto L5;

L2:
  ;
  np4 = _sh_ljs_double(0);
  np3 = _sh_ljs_double(134217727);
  np3 = _sh_ljs_bit_and_rjs_inline(shr, &np5, &np3);
  np3 = _sh_ljs_bool(_sh_ljs_get_double(np4) != _sh_ljs_get_double(np3));
  np2 = _sh_ljs_double(268435456);
  if(_sh_ljs_get_bool(np3)) goto L3;
  goto L4;

L3:
  ;
  np2 = _sh_ljs_double(32);
  goto L4;
L4:
  ;
  // PhiInst
  np1 = np2;
  goto L5;
L5:
  ;
  // PhiInst
  np0 = np1;
  goto L6;
L6:
  ;
  // PhiInst
  _sh_leave(shr, &locals.head, frame);
  return np0;
}
static unsigned char s_literal_val_buffer[9] = {114,0,0,0,0,0,0,0,0,};
static unsigned char s_obj_key_buffer[5] = {82,0,0,1,0,};
static const SHShapeTableEntry s_obj_shape_table[] = {
  { .key_buffer_offset = 0, .num_props = 2 },
};

static const SHSrcLoc s_source_locations[] = {
  { .filename_idx = 2, .line = 0, .column = 0 },
};

static SHNativeFuncInfo s_function_info_table[] = {
  { .name_index = 5, .arg_count = 0, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 0, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
  { .name_index = 1, .arg_count = 1, .prohibit_invoke = 2, .kind = 0 },
};
static const char s_ascii_pool[] = {
  'g', 'e', 't', 'H', 'i', 'g', 'h', 'e', 's', 't', 'P', 'r', 'i', 'o', 'r', 'i', 't', 'y', 'L', 'a', 'n', 'e', 's', '\0',
  'l', 'a', 'n', 'e', 's', 'T', 'o', 'E', 'v', 'e', 'n', 't', 'P', 'r', 'i', 'o', 'r', 'i', 't', 'y', '\0',
  '\0',
  'g', 'l', 'o', 'b', 'a', 'l', 'T', 'h', 'i', 's', '\0',
  '_', '_', 'n', 'i', 't', 'r', 'o', 'R', 'e', 'a', 'c', 't', 'L', 'a', 'n', 'e', 's', '\0',
  'g', 'l', 'o', 'b', 'a', 'l', '\0',
};
static const char16_t s_u16_pool[] = {
};
static const uint32_t s_strings[] = {0,23,3890473421,24,20,1339869510,45,0,0,46,10,4077459857,57,17,1829524389,75,6,615793799,};
#define CREATE_THIS_UNIT sh_export_nitro_react_lanes
struct UnitData {
  SHUnit unit;
  SHSymbolID symbol_data[6];
  SHWritePropertyCacheEntry write_prop_cache_data[1];
  SHReadPropertyCacheEntry read_prop_cache_data[1];
  SHPrivateNameCacheEntry private_name_cache_data[0];
  SHCompressedPointer object_literal_class_cache[1];
};
SHUnit *CREATE_THIS_UNIT(void) {
  struct UnitData *unit_data = calloc(sizeof(struct UnitData), 1);
  *unit_data = (struct UnitData){.unit = {.index = &unit_index,.num_symbols =6, .num_write_prop_cache_entries = 1, .num_read_prop_cache_entries = 1, .ascii_pool = s_ascii_pool, .u16_pool = s_u16_pool,.strings = s_strings, .symbols = unit_data->symbol_data,.write_prop_cache = unit_data->write_prop_cache_data,.read_prop_cache = unit_data->read_prop_cache_data, .private_name_cache = unit_data->private_name_cache_data, .obj_key_buffer = s_obj_key_buffer, .obj_key_buffer_size = 5, .literal_val_buffer = s_literal_val_buffer, .literal_val_buffer_size = 9, .obj_shape_table = s_obj_shape_table, .obj_shape_table_count = 1, .object_literal_class_cache = unit_data->object_literal_class_cache, .source_locations = s_source_locations, .source_locations_size = 1, .unit_main = _0_global, .unit_main_info = &s_function_info_table[0], .unit_name = "sh_compiled" }};
  return (SHUnit *)unit_data;
}

SHSymbolID *get_symbols(SHUnit *unit) {
  return ((struct UnitData *)unit)->symbol_data;
}

SHWritePropertyCacheEntry *get_write_prop_cache(SHUnit *unit) {
  return ((struct UnitData *)unit)->write_prop_cache_data;
}
SHReadPropertyCacheEntry *get_read_prop_cache(SHUnit *unit) {
  return ((struct UnitData *)unit)->read_prop_cache_data;
}
SHPrivateNameCacheEntry *get_private_name_cache(SHUnit *unit) {
  return ((struct UnitData *)unit)->private_name_cache_data;
}

#endif
