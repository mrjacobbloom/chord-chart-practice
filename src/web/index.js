import { ChordChartPracticeAppCore } from '../core/ChordChartPracticeAppCore.js';

/**
 * The web version of the chord chart practice tool. Implements the web renderer and metronome sound player.
 */
class WebChordChartPracticeApp extends ChordChartPracticeAppCore {

  CHORD_PARTS = /([A-G][b#x]*)([^/]*)(?:\/(.+))?/;

  $pauseButton = /** @type {HTMLButtonElement} */ (document.querySelector('#pauseButton'));
  $chordsArea = /** @type {HTMLDivElement} */ (document.querySelector('#chordsArea'));
  $settingsArea = /** @type {HTMLDivElement} */ (document.querySelector('#settingsArea'));
  /** @type {HTMLDivElement} */ $currentMeasure = /** @type {any} */ (null);
  /** @type {HTMLDivElement[]} */ $futureMeasures = [];

  $metronomeLow = /** @type {HTMLAudioElement} */ (document.querySelector('#metronomeLow'));
  $metronomeHigh = /** @type {HTMLAudioElement} */ (document.querySelector('#metronomeHigh'));

  constructor() {
    super();

    // Browsers mute audio before interaction so respect that
    this.settings.set('metronome', 0);

    this.buildSettingsArea();
    this.buildChordsArea();

    this.$pauseButton.addEventListener('click', () => {
      const newPlayState = this.togglePlayState();
      if (newPlayState === 'paused') {
        this.$pauseButton.textContent = 'Play'
      } else {
        this.$pauseButton.textContent = 'Pause'
      }
    });

    fetch('./resources/cadenceData.json')
      .then(response => response.json())
      .then(CADENCE_DATA => {
        this.init((/** @type {any} */ (window)).Tonal, CADENCE_DATA);
      });
  }

  buildChordsArea() {
    this.$chordsArea.innerHTML = '';
  
    this.$currentMeasure = document.createElement('div');
    this.$currentMeasure.classList.add('measure', 'current');
    this.$chordsArea.append(this.$currentMeasure);
  }

  buildSettingsArea() {
    this.$settingsArea.innerHTML = '';
    this.settings.map(setting => {
      // Don't show a UI for this metronomeDelay, trust browser playback to be more dependable than CLI
      if (setting.name === 'metronomeDelay') return;

      const $container = document.createElement('div');
      const $title = document.createElement('strong');
      $title.textContent = `${setting.displayName}:`


      $container.append($title, ' ');
      this.$settingsArea.append($container);

      if (setting.type === 'number') {
        const $value = document.createElement('span');
        $value.textContent = this.settings.getDisplayValue(setting.name);

        const $input = document.createElement('input');
        $input.type = 'range';
        $input.min = String(setting.min || '');
        $input.max = String(setting.max || '');
        $input.step = String(setting.increment || '');
        $input.valueAsNumber = setting.value;
        $input.addEventListener('input', () => {
          this.settings.set(setting.name, $input.valueAsNumber);
          $value.textContent = this.settings.getDisplayValue(setting.name);
        });

        $container.append(
          $value,
          ' ',
          $input
        );
      } else if (setting.type === 'boolean') {
        const $checkbox = document.createElement('input');
        $checkbox.type = 'checkbox';
        $checkbox.checked = setting.value;
        $checkbox.addEventListener('change', () => {
          this.settings.set(setting.name, $checkbox.checked)
        });
        $container.append($checkbox);
      } else if (setting.type === 'enum') {
        const $select = document.createElement('select');
        for (let i = 0; i < setting.enum.length; i++) {
          const $option = document.createElement('option');
          $option.value = String(i);
          $option.textContent = setting.enum[i];
          $select.append($option);
        }
        $select.value = String(setting.value);
        $select.addEventListener('change', () => {
          setting.value = Number($select.value);
        });
        $container.append($select);
      }
    });
  }

  /**
   * Get $futureMeasures to the right length by creating or destroying measure divs
   * @param {number} length 
   */
  buildFutureMeasures(length) {
    while(this.$futureMeasures.length > length) {
      this.$futureMeasures.pop()?.remove();
    }
    while(length > this.$futureMeasures.length) {
      const measure = document.createElement('div');
      measure.classList.add('measure');
      this.$chordsArea.append(measure);
      this.$futureMeasures.push(measure)
    }
  }

  /**
   * Replace #, b, ##, bb with the corresponding unicode symbols. Bypassed for the sec because their spacing is bad
   * @param {string} str 
   */
  useUnicodeAccidentals(str) {
    return str;
      // .replaceAll('bb', '𝄫')
      // .replaceAll('##', '𝄪')
      // .replaceAll('b', '♭')
      // .replaceAll('#', '♯');
  }

  /**
   * Populate a measure element with chords
   * @param {HTMLDivElement} $measure 
   * @param {string[]} chordStrs 
   */
  setMeasureContent($measure, chordStrs) {
    $measure.textContent = '';
    for (const chordStr of chordStrs) {
      let tonic = '';
      let symbol = '';
      let bass = '';
      if (chordStr === '%') {
        tonic = '%';
      } else {
        ([, tonic = '', symbol = '', bass = ''] = chordStr.match(this.CHORD_PARTS) || []);
      }

      tonic = this.useUnicodeAccidentals(tonic);
      symbol = this.useUnicodeAccidentals(symbol);
      bass = this.useUnicodeAccidentals(bass);

      if (!tonic) {
        tonic = String(chordStr); // failsafe: show whatever non-parseable thing we were passed as the chord
        console.warn(`Could not parse chord: ${chordStr}`);
      }

      if (String(symbol) === String(undefined)) {
        console.warn('The unparseable symbol thing happened again', { chordStr, tonic, symbol, bass });
      }

      const $chord = document.createElement('div');
      $chord.classList.add('chord');
      $measure.append($chord);

      const $tonic = document.createElement('div');
      $tonic.classList.add('chord-tonic');
      $tonic.textContent = tonic;
      $chord.append($tonic);

      const $rightSide = document.createElement('div');
      $rightSide.classList.add('chord-right-side');
      $chord.append($rightSide);

      if (symbol) {
        const $symbol = document.createElement('div');
        $symbol.classList.add('chord-symbol');
        $symbol.textContent = symbol;
        $rightSide.append($symbol);
      }

      if (bass) {
        const $bass = document.createElement('div');
        $bass.classList.add('chord-bass');
        $bass.textContent = `/${bass}`; // @todo make slash pretty
        $rightSide.append($bass);
      }
    }
  }

  /**
   * @param {boolean} isFirstBeat
   */
  playMetronomeSound(isFirstBeat) {
    if (isFirstBeat) {
      this.$metronomeHigh.currentTime = 0;
      this.$metronomeHigh.play();
    } else {
      this.$metronomeLow.currentTime = 0;
      this.$metronomeLow.play();
    }
  }

  onBeat() {
    const [currentMeasure, ...futureMeasures] = this.getMeasures();

    // get $futureMeasures to the right length
    this.buildFutureMeasures(futureMeasures.length)
    
    this.setMeasureContent(this.$currentMeasure, currentMeasure);
    for (let i = 0; i < futureMeasures.length; i++) {
      this.setMeasureContent(this.$futureMeasures[i], futureMeasures[i]);
    }

    this.$currentMeasure.style.setProperty('--measure-progress', `${this.getMeasureProgress() * 100}%`)
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new WebChordChartPracticeApp();
});
