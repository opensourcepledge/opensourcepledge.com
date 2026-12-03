// © Functional Software, Inc. dba Sentry
// SPDX-License-Identifier: Apache-2.0
// Written by Vlad Miricioiu <vlad@vlad.website>

import * as cheerio from 'cheerio';

import { getMembers } from "../members/common.ts";

type Job = {
  title: string;
  url: string;
};

export type JobSet = {
  companies: {
    [id: string]: Job[];
  };
}

type JobGetter = ((jobsUrl: string) => Promise<Job[]>);

type AshbyAppData = {
  organization: {
    name: string;
    hostedJobsPageSlug: string;
  };
  jobBoard: {
    jobPostings: {
      id: string;
      title: string;
    }[];
  };
};

type WorkableJobsData = {
  total: number;
  results: {
    shortcode: string;
    title: string;
  }[];
};

async function fetchJobBoard(url: string, options?: RequestInit) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${url}`);
  }
  return response;
}

async function getJobsForAshbyUrl(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();

  const reAppData = /window.__appData = (.*);\n/;
  const matches = page.match(reAppData);
  if (!matches || matches.length < 2) {
    throw new Error("Missing Ashby job board data");
  }

  const appData: AshbyAppData = JSON.parse(matches[1]);
  const slug = appData.organization.hostedJobsPageSlug;
  const jobPostings = appData.jobBoard.jobPostings;
  return jobPostings.map((posting) => ({
    title: posting.title,
    url: `https://jobs.ashbyhq.com/${slug}/${posting.id}`,
  }));
}

async function getJobsForWorkableUrl(jobsUrl: string) {
  const reCompanyId = /apply.workable.com\/api\/v3\/accounts\/([a-zA-Z0-9-_]*)\/jobs/;
  const idMatches = jobsUrl.match(reCompanyId);
  if (!idMatches || idMatches.length < 2) {
    throw new Error("Missing Workable company ID");
  }
  const companyId = idMatches[1];
  const res = await fetchJobBoard(jobsUrl, {
    method: 'POST',
    body: '{"query":"","department":[],"location":[],"remote":[],"workplace":[],"worktype":[]}',
  });
  const jobsData = (await res.json()) as WorkableJobsData;
  return jobsData.results.map((posting) => ({
    title: posting.title,
    url: `https://apply.workable.com/${companyId}/j/${posting.shortcode}/`,
  }));
}

async function getJobsForLeverUrl(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('.posting-title');
  return $postings.map(function() {
    return {
      title: $(this).find('h5').text(),
      url: $(this).attr('href') || '',
    }
  }).toArray();
}

async function getJobsForGreenhouseListUrl(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('.opening a');
  return $postings.map(function() {
    let url = $(this).attr('href') || '';
    if (url.startsWith('/')) {
      url = `https://boards.greenhouse.io${url}`;
    }
    return {
      title: $(this).text(),
      url: url,
    }
  }).toArray();
}

async function getJobsForGreenhouseTabularUrl(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('.job-post a');
  return $postings.map(function() {
    return {
      title: $(this).children().first().text(),
      url: $(this).attr('href') || '',
    }
  }).toArray();
}

async function getJobsForHeroDevsUrl(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('a[href^="/job-posting/"]');
  return $postings.map(function() {
    return {
      title: $(this).children().first().text(),
      url: 'https://www.herodevs.com' + $(this).attr('href'),
    }
  }).toArray();
}

async function getJobsForGitButlerUrl(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('.job-card');
  return $postings.map(function() {
    return {
      title: $(this).find('h3').text(),
      url: 'https://jobs.gitbutler.com' + $(this).find('a').attr('href'),
    }
  }).toArray();
}

async function getJobsForValTownUrl(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('a[href^="https://val-town.notion.site/"]');
  return $postings.map(function() {
    return {
      title: $(this).find('h3').text(),
      url: '' + $(this).attr('href'),
    }
  }).toArray();
}

async function getJobsForYcombinatorUrl(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('.ycdc-with-link-color a');
  return $postings.map(function() {
    return {
      title: $(this).text(),
      url: 'https://www.ycombinator.com' + $(this).attr('href'),
    }
  }).toArray();
}

async function getRailwayJobs(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('a[href^="/careers/"]');
  return $postings.map(function() {
    return {
      title: $(this).find('p:first-child').text(),
      url: 'https://railway.com' + $(this).attr('href'),
    }
  }).toArray();
}

async function getSerpApiJobs(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('a[href^="/careers/"]');
  return $postings.map(function() {
    return {
      title: $(this).find('h3').text(),
      url: 'https://serpapi.com' + $(this).attr('href'),
    }
  }).toArray();
}

async function getPydanticJobs(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('#join-the-team + h2 + p + div > div');
  return $postings.map(function() {
    return {
      title: $(this).find('h3:first-child').text(),
      url: 'https://pydantic.dev' + $(this).find('a').attr('href'),
    }
  }).toArray();
}

async function getSentryJobs(jobsUrl: string) {
  const page = await (await fetchJobBoard(jobsUrl)).text();
  const $ = cheerio.load(page);
  const $postings = $('a[class^="_jobLink"]');
  return $postings.map(function() {
    return {
      title: $(this).find('span:first-child').text(),
      url: 'https://sentry.io' + $(this).attr('href'),
    }
  }).toArray();
}

async function getJobsForUrl(jobsUrl: string) {
  const patternPairs: [RegExp, JobGetter][] = [
    [/\/\/jobs\.ashbyhq\.com/, getJobsForAshbyUrl],
    [/\/\/apply\.workable\.com/, getJobsForWorkableUrl],
    [/\/\/jobs\.lever\.co/, getJobsForLeverUrl],
    [/\/\/boards\.greenhouse\.io\/embed/, getJobsForGreenhouseListUrl],
    [/\/\/boards\.greenhouse\.io\/(?!embed)/, getJobsForGreenhouseListUrl],
    [/\/\/job-boards\.greenhouse\.io/, getJobsForGreenhouseTabularUrl],
    [/\/\/www\.herodevs\.com/, getJobsForHeroDevsUrl],
    [/\/\/jobs\.gitbutler\.com/, getJobsForGitButlerUrl],
    [/\/\/(www\.)?val\.town/, getJobsForValTownUrl],
    [/\/\/www\.ycombinator\.com/, getJobsForYcombinatorUrl],
    [/\/\/railway\.com/, getRailwayJobs],
    [/\/\/serpapi\.com/, getSerpApiJobs],
    [/\/\/pydantic\.dev/, getPydanticJobs],
    [/\/\/sentry\.io/, getSentryJobs],
  ];
  for (const [pattern, getterFn] of patternPairs) {
    if (pattern.test(jobsUrl)) {
      return getterFn(jobsUrl);
    }
  }
  throw new Error(`Unsupported jobs URL: ${jobsUrl}`);
}

export async function getJobSet(previous: JobSet) {
  const jobSet: JobSet = {
    companies: {},
  };
  const members = getMembers();
  for (const member of members) {
    if (member.jobsUrl) {
      console.log(`Getting jobs for ${member.id} from ${member.jobsUrl}`);
      try {
        const jobs = await getJobsForUrl(member.jobsUrl);
        jobSet.companies[member.id] = jobs;
        console.log(`Got ${jobs.length} jobs`);
      } catch (error) {
        console.warn(`Could not refresh jobs for ${member.id} at ${member.jobsUrl}`, error);
        if (Object.hasOwn(previous.companies, member.id)) {
          jobSet.companies[member.id] = previous.companies[member.id];
        }
      }
    }
  }
  return jobSet;
}
