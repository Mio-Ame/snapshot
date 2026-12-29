import { CHROME_POLISH_STYLE } from './styles/chrome-polish.js';
import { SNAPSHOT_POLISH_STYLE } from './styles/snapshot-polish.js';
import { EDITOR_POLISH_STYLE } from './styles/editor-polish.js';
import { MIGRATION_POLISH_STYLE } from './styles/migration-polish.js';
import { LAYOUT_POLISH_STYLE } from './styles/layout-polish.js';
import { SCHEME_POLISH_STYLE } from './styles/scheme-polish.js';
import { QUICK_SWITCHER_POLISH_STYLE } from './styles/quick-switcher-polish.js';
import { APPEARANCE_POLISH_STYLE } from './styles/appearance-polish.js';
import { DESIGN_FOUNDATION_STYLE } from './styles/design-foundation.js';
import { PRESET_SCHEMES_POLISH_CSS } from './styles/preset-schemes-polish.js';
import { BATCH5_EDITOR_CARD_POLISH_CSS } from './styles/batch5-editor-card-polish.js';
import { BATCH2_HOME_POLISH_STYLES } from './styles/batch2-home-polish.js';
import { BATCH6_PICKER_SCRIPTS_POLISH_CSS } from './styles/batch6-picker-scripts-polish.js';
import { IOS_POLISH_FIX_STYLE } from './styles/ios-polish-fix.js';

// Keep the original cascade order across the Shadow DOM styles.
export const CHRONO_POLISH_STYLE = [
  CHROME_POLISH_STYLE,
  SNAPSHOT_POLISH_STYLE,
  EDITOR_POLISH_STYLE,
  MIGRATION_POLISH_STYLE,
  SCHEME_POLISH_STYLE,
  QUICK_SWITCHER_POLISH_STYLE,
  APPEARANCE_POLISH_STYLE,
  LAYOUT_POLISH_STYLE,
  DESIGN_FOUNDATION_STYLE,
  PRESET_SCHEMES_POLISH_CSS,
  BATCH5_EDITOR_CARD_POLISH_CSS,
  BATCH2_HOME_POLISH_STYLES,
  BATCH6_PICKER_SCRIPTS_POLISH_CSS,
  IOS_POLISH_FIX_STYLE,
].join('');
