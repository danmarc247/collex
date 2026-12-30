/** First script of the page: shows the loading circle at once, then reads the game behind it. */
import '../base.css';
import { openIntroEarly } from '../overlays/introLoader';
import { readBootParams } from './params';

const { testMode, collapsePreview } = readBootParams(location.search);
const review = new URLSearchParams(location.search).has('review');
if (!testMode && !collapsePreview && !review) openIntroEarly();
void import('./index');
