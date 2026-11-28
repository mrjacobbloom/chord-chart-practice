import { SettingsMap } from '../core/SettingsMap.js';
import { COLORS } from './colors.js';

/**
 * UI for the Settings in the CLI version of the app
 */
export class SettingsViewer {

  /** @type {SettingsMap} */ settings = null;

  selectedRow = 0;


  /**
   * @param {SettingsMap} settings 
   */
  constructor(settings) {
    this.settings = settings;
  }

  /**
   * Handle key presses and stuff.
   * Adapted from https://stackoverflow.com/a/30687420
   * @param {string} keyString 
   * @returns {boolean} whether the input was caught by settingsManager or should be handled by the parent app
   * @public
   */
  handleKeyboardInput(keyString) {
    switch (keyString) {
      case '\u001B\u005B\u0041': { // up
        this.selectedRow--;
        if (this.selectedRow < 0) this.selectedRow = this.settings.length - 1;
        break;
      }
      case '\u001B\u005B\u0042': { // down
        this.selectedRow++;
        if (this.selectedRow > this.settings.length - 1) this.selectedRow = 0;
        break;
      }
      case '\u001B\u005B\u0043': { // right
        this.settings.increment(this.selectedRow);
        break;
      }
      case '\u001B\u005B\u0044': { // left
        this.settings.decrement(this.selectedRow);
        break;
      }
      default: {
        return false;
      }
    }
    return true;
  }

  drawInterface() {
    console.log(COLORS.dim('Close Settings: [s] - Move: [↑ ↓] - Change: [← →]'));
    console.log(COLORS.dim('Press any other key to exit.'));
    console.log('');
    this.settings.map((setting, index) => {
      let prettyValue = String(setting.value);
      if (setting.type === 'boolean') prettyValue = setting.value ? 'ON' : 'OFF';
      if (setting.type === 'enum') prettyValue = setting.enum[/** @type {any} */ (setting.value)];
      if (setting.valueSuffix) prettyValue += setting.valueSuffix;
      const line = `${setting.displayName}: ${prettyValue}`;
      console.log(index === this.selectedRow ? COLORS.gray(line) : line)
    });
    console.log('');
  }
}