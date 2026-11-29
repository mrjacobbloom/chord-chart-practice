/**
 * Manages the user-configurable settings for the app
 */
export class SettingsMap {
  /**
   * @type {Setting[]}
   * @private
   */
   settings = [
    { name: 'tempo', displayName: 'Tempo', type: 'number', value: 100, min: 20, max: 250, increment: 5, valueSuffix: ' BPM' },
    { name: 'timeSignature', displayName: 'Time Signature', type: 'number', value: 4, min: 1, max: 12, valueSuffix: '/4' },
    { name: 'chordDuration', displayName: 'Chord Duration', type: 'enum', value: 2, enum: ['1 Beat', '2 Beats', '1 Measure', '2 Measures'] },
    { name: 'lookahead', displayName: 'Phrase Look-ahead', type: 'number', value: 2, min: 0, max: 6 },
    { name: 'prediction', displayName: 'Chord Changes', type: 'enum', value: 1, enum: ['Random', 'Smart'] },
    { name: 'complexity', displayName: 'Chord Complexity', type: 'enum', value: 3, enum: ['Triads & Suspensions', '7ths', 'Chord Extensions', 'Altered Chords'] },
    { name: 'accidentals', displayName: 'Accidentals', type: 'enum', value: 2, enum: ['None', 'Avoid Enharmonics (ex. no Cb)', 'Single-Accidentals', 'Double-Accidentals'] },
    { name: 'bassNotes', displayName: 'Bass Notes', type: 'boolean', value: true },
    { name: 'metronome', displayName: 'Metronome', type: 'enum', value: 2, enum: ['OFF', 'Downbeat', 'Even Beats', 'Every Beat'] },
    { name: 'metronomeDelay', displayName: 'Metronome Delay', type: 'number', value: -10, min: -300, max: 100, increment: 5, valueSuffix: 'ms' }
  ];

  /**
   * Get a given setting
   * @template {Setting.Name} N
   * @param {N} name 
   * @returns {Setting.ValueTypeOf<N>}
   * @public
   */
  get(name) {
    const setting = this.settings.find(s => s.name === name);
    if (!setting) {
      throw new Error(`Setting "${name}" not found!`);
    }
    return /** @type {any} */ (setting.value);
  }

  /**
   * Set the given setting to the given value. Does NOT validate the value is in bounds!!!!
   * @template {Setting.Name} N
   * @param {N} name 
   * @param {Setting.ValueTypeOf<N>} value
   * @public
   */
  set(name, value) {
    const setting = this.settings.find(s => s.name === name);
    if (!setting) {
      throw new Error(`Setting "${name}" not found!`);
    }
    setting.value = value;
  }

  /**
   * Get a setting's value, as a display string
   * @param {Setting.Name | number} nameOrIndex
   * @returns {string}
   */
  getDisplayValue(nameOrIndex) {
    const setting = typeof nameOrIndex === 'number' ? this.settings[nameOrIndex] : this.settings.find(s => s.name === nameOrIndex);
    if (!setting) return '';

    let displayValue = String(setting.value);
    if (setting.type === 'boolean') displayValue = setting.value ? 'ON' : 'OFF';
    if (setting.type === 'enum') displayValue = setting.enum[/** @type {any} */ (setting.value)];
    if ('valueSuffix' in setting) displayValue += setting.valueSuffix;
    return displayValue;
  }

  /**
   * Increase the value of the given setting, by setting name or index
   * @param {Setting.Name | number} nameOrIndex
   * @public
   */
  increment(nameOrIndex) {
    const setting = typeof nameOrIndex === 'number' ? this.settings[nameOrIndex] : this.settings.find(s => s.name === nameOrIndex);
    if (!setting) return;
    if (setting.type === 'boolean') {
      setting.value = !setting.value
    } else if (setting.type === 'number') {
      setting.value = Math.min((+setting.value) + (setting.increment ?? 1), setting.max ?? Infinity);
    } else if (setting.type === 'enum') {
      setting.value = /** @type {any} */ (setting.value) + 1;
      if (setting.value > setting.enum.length - 1) setting.value = 0;
    }
  }

  /**
   * Decrease the value of the given setting, by setting name or index
   * @param {Setting.Name | number} nameOrIndex
   * @public
   */
  decrement(nameOrIndex) {
    const setting = typeof nameOrIndex === 'number' ? this.settings[nameOrIndex] : this.settings.find(s => s.name === nameOrIndex);
    if (!setting) return;
    if (setting.type === 'boolean') {
      setting.value = !setting.value
    } else if (setting.type === 'number') {
      setting.value = Math.max((+setting.value) - (setting.increment ?? 1), setting.min ?? -Infinity);
    } else if (setting.type === 'enum') {
      setting.value = /** @type {any} */ (setting.value) - 1;
      if (setting.value < 0) setting.value = setting.enum.length - 1;
    }
  }

  /**
   * Run the given function for every setting object and return array of its outputs
   * @type {<T>(cb: (setting: Setting, index: number) => T) => T[]} cb 
   */
  map(cb) {
    return this.settings.map(cb);
  }

  /**
   * Get the number of configurable settings.
   */
  getLength() {
    return this.settings.length;
  }
}