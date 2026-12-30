import { describeTemplates, describeTooEarly } from './playTemplate';

// Scenario: A template finishes its Zone
describeTemplates('vanguard_breacher', [1, 30]);
describeTooEarly('vanguard_breacher', [1, 5, 10]);
