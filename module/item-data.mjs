const f = foundry.data.fields;

function int(initial, min = 0, max = 10) {
  return new f.NumberField({ required: true, nullable: false, initial, min, max, integer: true });
}
function str(initial = '') {
  return new f.StringField({ required: true, nullable: false, initial });
}
// Flat dice bonuses to attributes or abilities (an occult charm adding +1 Larceny)
function bonuses() {
  return new f.ArrayField(new f.SchemaField({
    trait: str(''),
    value: new f.NumberField({ required: true, nullable: false, initial: 1, min: -5, max: 5, integer: true }),
  }), { required: true, initial: [] });
}

export class DisciplineData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const power = () => new f.SchemaField({
      name: str(''),
      desc: str(''),
      primary: str(''),
      secondary: str(''),
      difficulty: int(6, 2, 10),
      cost: str(''),
    });
    return {
      level: int(0, 0, 10),
      description: new f.HTMLField({ initial: '' }),
      powers: new f.SchemaField({
        lvl1: power(),
        lvl2: power(),
        lvl3: power(),
        lvl4: power(),
        lvl5: power(),
      }),
      // Levels 6+: the book offers several powers per level and a vampire
      // learns one per purchase, so these live in a list with a known flag
      elderPowers: new f.ArrayField(new f.SchemaField({
        level: int(6, 6, 10),
        name: str(''),
        desc: str(''),
        primary: str(''),
        secondary: str(''),
        difficulty: int(6, 2, 10),
        cost: str(''),
        known: new f.BooleanField({ initial: false }),
      }), { required: true, initial: [] }),
    };
  }
}

export class BackgroundData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const level = () => new f.SchemaField({
      name: str(''),
      desc: str(''),
    });
    return {
      rating: int(1, 0, 10),
      notes: str(''),
      description: new f.HTMLField({ initial: '' }),
      levels: new f.SchemaField({
        lvl1: level(),
        lvl2: level(),
        lvl3: level(),
        lvl4: level(),
        lvl5: level(),
      }),
    };
  }
}

export class MeritData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      cost: new f.NumberField({ required: true, nullable: false, initial: 1, min: -7, max: 7, integer: true }),
      meritType: str('physical'),
      bonuses: bonuses(),
      description: new f.HTMLField({ initial: '' }),
    };
  }
}

export class WeaponData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      weight: new f.NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      damage: str('0'),
      damageType: str('lethal'),
      difficulty: int(6, 1, 10),
      conceal: str('P'),
      range: str(''),
      capacity: str(''),
      ammo: str(''),
      rate: str(''),
      // '' = judge by rate (10+ can full auto), 'yes'/'no' = the two liars
      // in the compendium (USAS-12 hoses at rate 6, the 93R is burst-only)
      fullAuto: str(''),
      burst: new f.BooleanField({ initial: false }),
      hands: int(1, 1, 2),
      // bullets bruise Kindred: firearm damage downgrades to bashing on
      // vampires unless the shot is aimed at the head
      firearm: new f.BooleanField({ initial: false }),
      // cold (unforged) iron: the fae cannot soak what it deals
      coldIron: new f.BooleanField({ initial: false }),
      // set automatically: the second one-handed weapon equipped rides here
      offHand: new f.BooleanField({ initial: false }),
      requireTrait: str(''),
      requireMin: int(0, 0, 5),
      equipped: new f.BooleanField({ initial: false }),
      bonuses: bonuses(),
      description: new f.HTMLField({ initial: '' }),
    };
  }
}

export class ArmorData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      weight: new f.NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      rating: int(0, 0, 5),
      penalty: new f.NumberField({ required: true, nullable: false, initial: 0, min: -5, max: 0, integer: true }),
      equipped: new f.BooleanField({ initial: false }),
      bonuses: bonuses(),
      description: new f.HTMLField({ initial: '' }),
      bottomWear: str('none'),
      topWear: str('none'),
    };
  }
}

export class EquipmentData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      weight: new f.NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      quantity: int(1, 0, 999),
      equipped: new f.BooleanField({ initial: false }),
      bonuses: bonuses(),
      description: new f.HTMLField({ initial: '' }),
    };
  }
}

export class PathData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const power = () => new f.SchemaField({
      name: str(''),
      desc: str(''),
      primary: str(''),
      secondary: str(''),
      difficulty: int(6, 2, 10),
      cost: str(''),
    });
    return {
      level: int(0, 0, 10),
      category: str('thaumaturgical'),
      description: new f.HTMLField({ initial: '' }),
      powers: new f.SchemaField({
        lvl1: power(),
        lvl2: power(),
        lvl3: power(),
        lvl4: power(),
        lvl5: power(),
      }),
    };
  }
}

export class RitualData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      level: int(1, 1, 5),
      ritualType: str('thaumaturgical'),
      // Casting roll: Int + Occult by the book; difficulty 0 means 3 + level (max 9)
      primary: str('attributes.intelligence'),
      secondary: str('abilities.occult'),
      difficulty: int(0, 0, 10),
      description: new f.HTMLField({ initial: '' }),
    };
  }

  get castDifficulty() {
    return this.difficulty || Math.min(3 + (this.level || 1), 9);
  }
}

export class ContainerData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      weight: new f.NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      capacity: int(0, 0, 100),
      penalty: new f.NumberField({ required: true, nullable: false, initial: 0, min: -5, max: 0, integer: true }),
      // A place rather than luggage: exempt from carrying capacity
      haven: new f.BooleanField({ initial: false }),
      equipped: new f.BooleanField({ initial: false }),
      bonuses: bonuses(),
      description: new f.HTMLField({ initial: '' }),
    };
  }
}

export class ClanData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      weakness: str(''),
      disciplines: new f.ArrayField(str(''), { required: true, initial: [] }),
      description: new f.HTMLField({ initial: '' }),
    };
  }
}

export class EnlightenmentData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      bearing: str(''),
      // Shown under the bearing line on the sheet, like Humanity's note
      // about appearing normal and winning sympathy
      bearingNote: str(''),
      conscience: str('Conviction'),
      selfControl: str('Self-Control'),
      description: new f.HTMLField({ initial: '' }),
    };
  }
}
