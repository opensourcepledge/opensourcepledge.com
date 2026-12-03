#!/usr/bin/env -S npx tsx

// © Functional Software, Inc. dba Sentry
// SPDX-License-Identifier: Apache-2.0
// Written by Vlad Miricioiu <vlad@vlad.website>

// Must be run in repository root.

import * as fs from 'fs';
import { getJobSet } from '../index.ts';

const cachePath = 'data/jobSet.json';
const previous = fs.existsSync(cachePath)
  ? JSON.parse(fs.readFileSync(cachePath, 'utf8'))
  : { companies: {} };
const jobSet = await getJobSet(previous);
const companies = Object.values(jobSet.companies);
const nTotalJobs = companies.reduce((total, jobs) => total + jobs.length, 0);

console.log(`Got ${nTotalJobs} jobs for ${companies.length} companies`);
if (nTotalJobs === 0) {
  throw new Error('Got a total of 0 jobs. Aborting cache update');
}

fs.writeFileSync(cachePath, JSON.stringify(jobSet));
