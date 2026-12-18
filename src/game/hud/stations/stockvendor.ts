/** Gaffer and Script Supervisor: a stock list with BUY; the supervisor also shows the Telemetry Log. */
import { h } from '../dom';
import { STR } from '../strings';
import { type StationCtx, section, stockList } from './common';

export function buildGaffer(c: StationCtx): HTMLElement[] {
  return [section('STOCK', stockList(c, 'gaffer', c.s.stock.gaffer))];
}

export function buildSupervisor(c: StationCtx): HTMLElement[] {
  const t = c.s.telemetry;
  const log = h('dl', { class: 'telemetry', 'data-testid': 'telemetry-log' });
  const row = (k: string, v: number) => log.append(h('dt', { text: k }), h('dd', { text: String(v) }));
  row(STR.supervisor.deaths, t.deaths);
  row(STR.supervisor.fellFor, t.fellFor);
  row(STR.supervisor.sectors, t.sectorsCleared);
  row(STR.supervisor.best, t.bestDepth);
  return [
    section('STOCK', stockList(c, 'supervisor', c.s.stock.supervisor)),
    section(STR.supervisor.log, log),
  ];
}
