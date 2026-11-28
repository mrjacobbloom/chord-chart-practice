import Tonal from 'tonal';
import path from 'path';
import fs from 'fs';

import { ChordChartPracticeAppCore } from '../core/ChordChartPracticeAppCore.js';
import { COLORS } from './colors.js';
import { Player } from './Player.js';
import { SettingsViewer } from './SettingsViewer.js';

const MEASURE_CHAR_LENGTH = 10;

/**
 * The CLI version of the chord chart practice tool. Implements the CLI renderer and metronome sound player.
 */
export class CLIChordChartPracticeApp extends ChordChartPracticeAppCore {

  settingsOpen = false;
  /** @type {SettingsViewer} */ settingsViewer;

  /**
   * Plays a given sound.
   * @private
   * @readonly
   */
  player = new Player();

  constructor() {
    super();

    const cadenceDataPath = path.resolve('./resources/cadenceData.json');
    const cadenceDataRaw = fs.readFileSync(cadenceDataPath, 'utf-8');
    const CADENCE_DATA = JSON.parse(cadenceDataRaw);

    this.settingsViewer = new SettingsViewer(this.settings);
    this.setupKeyboardInput();

    this.init(Tonal, CADENCE_DATA);
  }

  /**
   * Setup keyboard input.
   * Adapted from https://stackoverflow.com/a/30687420
   * @private
   */
  setupKeyboardInput() {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', this.handleKeyboardInput.bind(this));
  }

  /**
   * Handle key presses and stuff.
   * Adapted from https://stackoverflow.com/a/30687420
   * @param {Buffer} key
   * @private
   */
  handleKeyboardInput(key) {
    const keyString = key.toString();
    if (this.settingsOpen && this.settingsViewer.handleKeyboardInput(keyString)) {
      // noop, input was handled by settingsManager
    } else if (keyString === 's') {
      this.settingsOpen = !this.settingsOpen;
      this.settingsViewer.selectedRow = 0;
    } else if (keyString === ' ') {
      this.togglePlayState();
    } else {
      process.exit();
    }

    // Redraw the interface immediately so the user believes the feedback is real
    this.drawInterface();
  }

  /**
   * Pad the given measure (chords array) as a string (centered in 10 spaces)
   * @param {string[]} measure
   * @private
   */
  padMeasure(measure) {
    const chordsStr = measure.join(' ');
    const length = Math.max(1, MEASURE_CHAR_LENGTH - chordsStr.length - 1)
    return ` ${chordsStr}${' '.repeat(length)}`;
  }

  /**
   * Use ANSI color codes to highlight the given string into a progress bar!
   * @param {string} string
   * @param {number} progress Progress in the measure, as a number 0-1
   * @private
   */
  progressBarIfyString(string, progress) {
    const progressLength = Math.round(progress * string.length);
    const progressPart = string.substring(0, progressLength);
    const remainderPart = string.substring(progressLength);
    return `${COLORS.gray(progressPart)}${remainderPart}`;
  }
  
  /**
   * Generate the "chord line" of the CLI
   * @private
   */
  genChordLine() {
    const [currentMeasure, ...futureMeasures] = this.getMeasures();
    const currentMeasureProgressBar = this.progressBarIfyString(this.padMeasure(currentMeasure), this.getMeasureProgress());
    const futureMeasuresRendered = futureMeasures.map(m => this.padMeasure(m)).join('|');
    return `|${currentMeasureProgressBar}|${COLORS.dim(futureMeasuresRendered)} `; // Space on the end because cursor is ugly
  }

  /**
   * Play a metronome tick sound.
   * @param {boolean} isFirstBeat 
   */
  playMetronomeSound(isFirstBeat) {
    this.player.play(isFirstBeat ? 'resources/high2.mp3' : 'resources/low2.mp3');
  }

  onBeat() {
    this.drawInterface();
  }

  /**
   * Draw the interface. Runs in the "main loop" on each beat, or on keyboard input
   */
  drawInterface() {
    console.clear();
    if (this.settingsOpen) {
      this.settingsViewer.drawInterface();
    } else {
      console.log(COLORS.dim('Play/Pause: [space]'));
      console.log(COLORS.dim('Open Settings: [s]'));
      console.log(COLORS.dim('Press any other key to exit.'));
      console.log('');
    }
    process.stdout.write(this.genChordLine()); // use stdout.write just to keep cursor on this line.
  }
}