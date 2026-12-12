import { plans } from "@/constants/plans";
import { getCurrentPlan } from "@/api/license.api";
import {
  callWorkerCommand,
  getProjectData,
  getProjectId,
  isNormal,
  isWordpress,
} from "@/helpers/functions";
import { fetcherWorker } from "@/helpers/defineWorkers";
import { db } from "@/helpers/db";

const normalizeLimit = ({ limit, usage, feature }) => {
  const allowed = !(usage >= limit);
  if (limit === "unlimited") {
    return {
      allowed: true,
      reached: false,
      limit: "unlimited",
      usage,
      feature,
    };
  }

  return {
    allowed,
    reached: !allowed,
    limit,
    usage,
    feature,
  };
};

/**
 * Check whether the user has reached a feature limit.
 *
 * @param {keyof import("@/helpers/types").Plan["features"]} feature - Key from plan.features
 * @param {number} currentUsage - Current number of items used
 * @param {object} [plan] - Optional plan override
 */
export function checkFeatureLimit(
  feature,
  currentUsage,
  plan = getCurrentPlan(),
) {
  const activePlan = plan ?? plans.find((item) => item.slug === "free");

  if (!activePlan) {
    return {
      allowed: false,
      reached: true,
      limit: 0,
      usage: currentUsage,
      feature,
    };
  }

  const limit = activePlan.features[feature];

  // Unknown feature: don't accidentally block the user.
  if (limit === undefined) {
    return {
      allowed: true,
      reached: false,
      limit: null,
      usage: currentUsage,
      feature,
    };
  }

  // Unlimited feature.
  if (limit === "unlimited") {
    return {
      allowed: true,
      reached: false,
      limit: "unlimited",
      usage: currentUsage,
      feature,
    };
  }

  // Non-numeric values, such as the blocks array, aren't usage limits.
  if (typeof limit !== "number") {
    return {
      allowed: true,
      reached: false,
      limit,
      usage: currentUsage,
      feature,
    };
  }

  const reached = currentUsage >= limit;

  return {
    allowed: !reached,
    reached,
    limit,
    usage: currentUsage,
    remaining: Math.max(0, limit - currentUsage),
    plan: activePlan,
    feature,
  };
}

export async function checkFeaturesLimit(projectId) {
  console.log("project id : ", projectId);

  const projectData = await db.projects.get(projectId);
  const plan = getCurrentPlan();

  let pages = [];
  let symbols = [];
  let templates = [];
  let posts = [];
  let snippets = [];

  if (isNormal()) {
    pages = Object.keys(projectData?.pages || {});
    symbols = Object.values(projectData?.blocks || {}).filter(
      (block) => block.type === "symbol",
    );
    templates = Object.values(projectData?.blocks || {}).filter(
      (block) => block.type === "template",
    );
    posts = [];
  } else if (isWordpress()) {
    const all_inf_posts = await callWorkerCommand(
      fetcherWorker,
      "wp_get_posts_with_inf_meta",
      { projectId: getProjectId() },
    );

    const excludes = [
      `inf_symbols`,
      `inf_blocks`,
      `inf_template`,
      `inf_motions`,
      `inf_snippets`,
      "page",
      "pages",
    ];

    pages = all_inf_posts.filter((post) =>
      ["page", "pages"].includes(post.type),
    );
    posts = all_inf_posts.filter((post) => !excludes.includes(post.type));
    symbols = all_inf_posts.filter((post) => post.type === "inf_symbols");
    templates = all_inf_posts.filter((post) => post.type === "inf_template");
    snippets = all_inf_posts.filter((post) => post.type === "inf_snippets");
  }

  ["pages", "symbols", "templates", "posts"].forEach((feature) => {
    delete projectData[feature];
  });

  // Older projects may not have every collection yet. Count missing ones as
  // empty instead of throwing `Cannot read properties of undefined (reading 'length')`.
  const count = (value) => (Array.isArray(value) ? value.length : 0);

  const features = [
    checkFeatureLimit("pages", count(pages)),
    checkFeatureLimit("symbols", count(symbols)),
    checkFeatureLimit("templates", count(templates)),
    checkFeatureLimit("posts", count(posts)),
    checkFeatureLimit(
      "interactions",
      Object.keys(projectData?.interactions || {}).length,
    ),
    checkFeatureLimit("motions", Object.keys(projectData?.motions || {}).length),
    checkFeatureLimit(
      "snippets",
      Object.keys(projectData?.snippets || {})?.length || 0,
    ),
    checkFeatureLimit(
      "fonts",
      Object.keys(projectData?.fonts || {})?.length || 0,
    ),
    checkFeatureLimit("rest_api_models", count(projectData?.restAPIModels)),
    checkFeatureLimit("css_header_libraries", count(projectData?.cssLibs)),
    checkFeatureLimit(
      "javascript_header_libraries",
      count(projectData?.jsHeaderLibs),
    ),
    checkFeatureLimit(
      "javascript_footer_libraries",
      count(projectData?.jsFooterLibs),
    ),
    checkFeatureLimit("ai", count(projectData?.aiChats)),
    checkFeatureLimit("themes", projectData?.themes?.config?.length || 0),
    checkFeatureLimit(
      "wordpress_queries",
      Object.keys(projectData?.queries || {})?.length || 0,
    ),
    checkFeatureLimit(
      "wordpress_conditions",
      Object.keys(projectData?.conditions || {})?.length || 0,
    ),
    normalizeLimit({
      limit: plan.integrations.dropbox.times * 2,
      usage: projectData?.dbx_pull_times + projectData?.dbx_push_times,
      feature: "dropbox",
    }),
    normalizeLimit({
      limit: plan.projects,
      usage: (await db.projects?.toArray())?.length || 0,
      feature: "projects",
    }),
    normalizeLimit({
      limit: plan.integrations.wordpress.times,
      usage:
        (await db.projects.toArray()).filter((pr) => pr.app_type === "wordpress")?.length || 0,
      feature: "wordpress projects",
    }),
  ];

  return features;
}

/**
 * Check the maximum number of projects.
 * Call before creating or importing a NEW project.
 */
export async function checkProjectLimit() {
  const plan = getCurrentPlan();
  const allProjects = (await db.projects.toArray()).length;
  const wordpressProjects = (
    (await db.projects.toArray()).filter((pr) => pr.app_type === "wordpress")
  ).length;

  return [
    normalizeLimit({
      limit: plan.projects,
      usage: allProjects,
      feature: "projects",
    }),
    normalizeLimit({
      limit: plan.integrations.wordpress.times,
      usage: wordpressProjects,
      feature: "wordpress projects",
    }),
  ];

  // const limit = plan?.projects ?? 0;

  // if (limit === "unlimited") {
  //   return {
  //     allowed: true,
  //     reached: false,
  //     limit: "unlimited",
  //     usage: currentProjectCount,
  //     plan,
  //   };
  // }

  // const reached = currentProjectCount >= limit;

  // return {
  //   allowed: !reached,
  //   reached,
  //   limit,
  //   usage: currentProjectCount,
  //   remaining: Math.max(0, limit - currentProjectCount),
  //   plan,
  // };
}

export const isLimitHited = async () => {
  const id = getProjectId() || window.projectId;
  const features = id ? await checkFeaturesLimit(id) : await checkProjectLimit();
  return features.some((feature) => feature.reached);
};
