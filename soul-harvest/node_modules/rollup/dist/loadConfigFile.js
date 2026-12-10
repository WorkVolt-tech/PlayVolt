/*
  @license
	Rollup.js v4.70.1
	Tue, 08 Dec 2026 14:43:55 GMT - commit 82ddf3ac0753c92c2921ef011d3caa325f9191b9

	https://github.com/rollup/rollup

	Released under the MIT License.
*/
'use strict';

Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

const setEnvironment = require('./shared/setEnvironment.js');
require('node:crypto');
require('node:fs/promises');
require('node:module');
require('node:path');
require('node:process');
require('node:url');
require('./shared/rollup.js');
require('./shared/parseAst.js');
require('./native.js');
require('path');
require('node:perf_hooks');
require('./getLogFilter.js');

const loadConfigFile = async (fileName, commandOptions = {}, watchMode = false) => {
    setEnvironment.setEnvironment(commandOptions.environment);
    return setEnvironment.loadConfigFile(fileName, commandOptions, watchMode);
};

exports.loadConfigFile = loadConfigFile;
//# sourceMappingURL=loadConfigFile.js.map
