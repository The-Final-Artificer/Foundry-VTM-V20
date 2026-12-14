import { MortalData } from './mortal-data.mjs';

const f = foundry.data.fields;

function int(initial, min, max) {
  return new f.NumberField({ required: true, nullable: false, initial, min, max, integer: true });
}

// The fae (V20 p. 383): built like mortals, with a pool of Glamour that pays
// for their equivalent Disciplines wherever a vampire would spend blood. It is
// kept under `blood` so every Discipline finds it where it already looks.
export class FaerieData extends MortalData {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      blood: new f.SchemaField({
        value: int(5, 0, 20),
        max: int(5, 1, 20),
      }),
      // a faerie's traits are not held to a mortal's five dots
      traitCap: int(5, 5, 10),
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData();
    this.traitMax = this.traitCap;
    if (this.blood.value > this.blood.max) this.blood.value = this.blood.max;
    // the book names no limit on Glamour spent in a turn
    this.bloodPerTurn = this.blood.max;
  }
}
