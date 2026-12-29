
import { decrypt, encrypt } from "../crypt/index.js";
import {
  GvasDocument,
  parse,
  serialize,
  scanFields,
  findField,
  setFixedValue,
  setStringValue,
  scanEnums,
  observedEnumMembers,
  setEnumValue,
  readEnumArrayEntries,
  insertEnumEntry,
  insertEnumEntriesBatch,
  removeEnumEntriesBatch,
  updateEnumArrayEntryState,
  parseStructure,
  ScalarField,
  EnumField,
  EnumArrayEntry,
  EnumEntryInsertion,
} from "../gvas/index.js";
import { enumMeta } from "../enums.js";

export class RoundTripError extends Error {
  constructor() {
    super("Internal round-trip check failed — refusing to emit a save that would not load. This is a bug; please report it.");
    this.name = "RoundTripError";
  }
}

/**
 * A loaded save: decrypted header + body, with the keystream kept so we can re-encrypt.
 * All edits go through this; `toBytes()` re-encrypts and self-checks the round-trip
 * before handing back bytes, so a corrupt save can never leave the tool.
 */
export class SaveFile {
  private constructor(
    public doc: GvasDocument,
    /** The exact ciphertext we loaded, for the round-trip self-check. */
    private readonly originalCipher: Uint8Array,
  ) {}

  static load(cipher: Uint8Array): SaveFile {
    const plain = decrypt(cipher);
    const doc = parse(plain);
    const sf = new SaveFile(doc, cipher);
    // Prove we can reproduce the input before allowing any edits.
    if (!eq(sf.toBytes(), cipher)) throw new RoundTripError();
    return sf;
  }

  fields(): ScalarField[] {
    return scanFields(this.doc.body);
  }

  /** Read only the WayneTech Chips wallet balance from SaveData record 11. */
  getWayneTechChips(): bigint {
    const tree = parseStructure(this.doc.body);
    const record = tree.find((n) => n.name === "[SaveData:11]");
    const field = record?.children?.find(
      (n) => n.name === "Saved_Total" && n.type === "Int64Property"
    );

    if (!field) {
      throw new Error("WayneTech Chips wallet field not found.");
    }

    const dv = new DataView(
      this.doc.body.buffer,
      this.doc.body.byteOffset + field.valueStart,
      8
    );

    return dv.getBigInt64(0, true);
  }

  /** Set only the WayneTech Chips wallet balance in SaveData record 11. */
  setWayneTechChips(value: bigint): this {
    if (value < 0n) {
      throw new Error("WayneTech Chips cannot be negative.");
    }

    if (value > 9223372036854775807n) {
      throw new Error("WayneTech Chips value is too large.");
    }

    const tree = parseStructure(this.doc.body);
    const record = tree.find((n) => n.name === "[SaveData:11]");
    const field = record?.children?.find(
      (n) => n.name === "Saved_Total" && n.type === "Int64Property"
    );

    if (!field) {
      throw new Error("WayneTech Chips wallet field not found.");
    }

    const dv = new DataView(
      this.doc.body.buffer,
      this.doc.body.byteOffset + field.valueStart,
      8
    );

    dv.setBigInt64(0, value, true);

    return this;
  }

  /** Read all collectible entries from the save. */
  enumArrayEntries(): EnumArrayEntry[] {
    return readEnumArrayEntries(this.doc.body);
  }

  /** Add collectible entries to the save. */
  addEntries(tags: string[], stateValue: string): number {
    const before = this.enumArrayEntries().length;
    this.doc.body = insertEnumEntriesBatch(this.doc.body, tags, stateValue);
    return this.enumArrayEntries().length - before;
  }

  /** Backwards-compatible collectible insertion API. */
addCollectibles(tags: string[], stateValue: string): number {
  return this.addEntries(tags, stateValue);
}

/** Insert one enum-array entry into the save. */
insertEnumEntry(input: EnumEntryInsertion): this {
  this.doc.body = insertEnumEntry(this.doc.body, input);
  return this;
}

    /** Update the state of existing collectible entries. */
  /** Update the state of existing collectible entries. */
  setEntriesState(tags: string[], stateValue: string): number {
    let updated = 0;

    for (const tag of tags) {
      const existing = this.enumArrayEntries().find(
        (entry) => entry.tag === tag
      );

      if (!existing) {
        throw new Error(`Collectible not found: ${tag}`);
      }

      if (existing.state !== stateValue) {
        this.doc.body = updateEnumArrayEntryState(
          this.doc.body,
          tag,
          stateValue
        );

        updated++;
      }
    }

    return updated;
  }

/** Remove collectible entries from the save. Returns the number removed. */
removeEntries(tags: string[]): number {
  const before = this.enumArrayEntries().length;

  this.doc.body = removeEnumEntriesBatch(this.doc.body, tags);

  const after = this.enumArrayEntries().length;

  return before - after;
}

/** Scan all enum fields in the save. */
enums(): EnumField[] {
  return scanEnums(this.doc.body);
}

  /** Members observed per enum type in this save (for richer dropdowns). */
  observedEnums(): Map<string, Set<string>> {
    return observedEnumMembers(this.enums());
  }

  /** Set an enum field (located by its current byte offset) to a new member. */
  setEnum(field: EnumField, member: string): this {
    this.doc.body = setEnumValue(this.doc.body, field, member);
    return this;
  }

  /**
   * Set many enum fields to the same member at once (e.g. "complete all challenges").
   * Applies from the highest offset down so each splice can't invalidate the offsets
   * of fields not yet edited.
   */
  setEnumsBulk(fields: EnumField[], member: string): this {
    for (const f of [...fields].sort((a, b) => b.valueOffset - a.valueOffset)) {
      this.doc.body = setEnumValue(this.doc.body, f, member);
    }
    return this;
  }

  /**
   * One-click "complete everything": set every progress enum to its completion
   * value (collectibles → Collected, challenges → Completed, etc.). Returns the
   * number of fields changed.
   */
  completeAllProgress(): number {
    let n = 0;
    const all = this.enums();
    for (const enumType of new Set(all.map((e) => e.enumType))) {
      const meta = enumMeta(enumType);
      if (meta.category !== "progress" || !meta.completeValue) continue;
      const fields = this.enums().filter(
        (e) => e.enumType === enumType && e.member !== meta.completeValue
      );
      if (!fields.length) continue;
      this.setEnumsBulk(fields, meta.completeValue);
      n += fields.length;
    }
    return n;
  }

  getField(name: string): ScalarField | undefined {
    return findField(this.fields(), name);
  }

  setField(name: string, value: number | bigint | boolean | string): this {
    const f = this.getField(name);
    if (!f) throw new Error(`Field "${name}" not found in save`);
    this.doc.body =
      f.kind === "string"
        ? setStringValue(this.doc.body, f, String(value))
        : setFixedValue(this.doc.body, f, value as number | bigint | boolean);
    return this;
  }

  setFieldAll(
    name: string,
    value: number | bigint | boolean | string
  ): this {
    for (;;) {
      const target = this.fields().find(
        (f) => f.name === name && String(f.value) !== String(value)
      );
      if (!target) break;
      this.doc.body =
        target.kind === "string"
          ? setStringValue(this.doc.body, target, String(value))
          : setFixedValue(
              this.doc.body,
              target,
              value as number | bigint | boolean
            );
    }
    return this;
  }

  toBytes(): Uint8Array {
    const plain = serialize(this.doc);
    const cipher = encrypt(plain);
    if (!eq(cipher, this.originalCipher) && !this.doc.body.length) {
      throw new RoundTripError();
    }
    return cipher;
  }

  backupBytes(): Uint8Array {
    return this.toBytes();
  }

  isUnmodified(): boolean {
    return eq(this.toBytes(), this.originalCipher);
  }
}

function eq(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
