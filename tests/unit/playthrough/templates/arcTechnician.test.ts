import { describeTemplates, describeTooEarly } from './playTemplate';

// Scenario: A template finishes its Zone
describeTemplates('arc_technician', [30]);
describeTooEarly('arc_technician', [1, 5, 10]);
