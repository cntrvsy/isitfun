/**
 * @strata-layout {
 *   "user": {
 *     "x": 480,
 *     "y": 101
 *   },
 *   "session": {
 *     "x": 889,
 *     "y": 40
 *   },
 *   "account": {
 *     "x": 889,
 *     "y": 452
 *   },
 *   "verification": {
 *     "x": 40,
 *     "y": 40
 *   },
 *   "projects": {
 *     "x": 40,
 *     "y": 1186
 *   },
 *   "projectAccessKeys": {
 *     "x": 411,
 *     "y": 1092
 *   },
 *   "gameBuilds": {
 *     "x": 1214,
 *     "y": 1092
 *   },
 *   "telemetrySessions": {
 *     "x": 2129,
 *     "y": 40
 *   },
 *   "playtestPins": {
 *     "x": 1341,
 *     "y": 40
 *   },
 *   "GAMES_BUCKET": {
 *     "x": 870,
 *     "y": 1151,
 *     "public": false,
 *     "cors": true,
 *     "folders": {
 *       "builds": "application/zip",
 *       "telemetry-logs": "application/json"
 *     },
 *     "relations": [
 *       {
 *         "to": "gameBuilds"
 *       }
 *     ]
 *   },
 *   "TELEMETRY_BUFFER": {
 *     "x": 1721,
 *     "y": 218,
 *     "path": "../../../../apps/api/src/durable-objects/TelemetrySessionDO.ts",
 *     "class": "TelemetrySessionDO",
 *     "methods": [
 *       "fetch",
 *       "alarm"
 *     ],
 *     "relations": [
 *       {
 *         "to": "telemetrySessions"
 *       },
 *       {
 *         "to": "GAMES_BUCKET"
 *       }
 *     ]
 *   },
 *   "ISITFUN_KV": {
 *     "x": 1602,
 *     "y": 1092,
 *     "schema": {
 *       "sessionToken": "string",
 *       "rateLimit": {
 *         "type": "number",
 *         "ttl": 60
 *       }
 *     }
 *   },
 *   "DRIFTER_CONTROL": {
 *     "x": 1602,
 *     "y": 1325,
 *     "schema": {
 *       "drifterFlag": "boolean",
 *       "killSwitch": "boolean"
 *     }
 *   }
 * }
 */

export * from './utils';
export * from './auth';
export * from './projects';
export * from './builds';
export * from './telemetry';
