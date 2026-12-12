import {
  buildWpHeaderScripts,
  buildWpScripts,
  buildWpStyles,
  getExternalWpScriptConfigs,
  getUploadMimeType,
  isExternalManagedScript,
} from "@/constants/shared";
import {
  fileNameToMediaSlug,
  functionFromString,
  getFonts,
  toQueryParams,
} from "@/helpers/bridge";
import { db } from "@/helpers/db";
import {
  loopOnInfMetaInteractionsData,
  loopOnInfMetaMotionsData,
} from "@/Apps/wordpress/helpers";
import {
  clone,
  cloneDeep,
  isArray,
  isBoolean,
  isFunction,
  isNumber,
  isPlainObject,
  isString,
} from "lodash";
import mime from "mime";


import {
  normalizeWpSiteUrl,
  wpBasicAuthHeader,
} from "../../../mcp/src/wordpress-contract.js";

/**
 * Build a WordPress "Basic" Authorization header value from stored WP credentials.
 *
 * Delegates to the shared WordPress contract (mcp/src/wordpress-contract.js)
 * so the builder and the MCP server use one auth implementation; the runtime
 * encoder resolves to the browser's `btoa` here, matching the legacy behavior.
 *
 * @param {import('@/helpers/types').Wp_Meta} wp_meta - Connection meta for the target site (username + application password).
 * @returns {string} A `Basic <base64>` string ready to use as an `Authorization` header.
 */
export function createWpToken(wp_meta) {
  return wpBasicAuthHeader(wp_meta);
}

/**
 * Build a full REST URL for a WordPress site from its stored meta.
 *
 * Delegates to the shared WordPress contract; the shared implementation
 * preserves the builder's `http://` default for bare hosts (Laragon/.test
 * dev sites) via the contract's `insecureDefault` option.
 *
 * @param {import('@/helpers/types').Wp_Meta} wp_meta - Connection meta containing `website_url`.
 * @param {string} [endpoint="wp/v2"] - REST namespace to target (e.g. `"wp/v2"`, the Infinitely plugin namespace).
 * @returns {string} Full `<site>/wp-json/<endpoint>` URL.
 */
export function createWebsiteLink(wp_meta = {}, endpoint = `wp/v2`) {
  return `${normalizeWpWebsiteUrl(wp_meta.website_url)}/wp-json/${endpoint}`;
}

const PROBE_TIMEOUT_MS = 5000;

/**
 * Strip trailing slashes and make sure a bare host becomes a usable origin.
 *
 * Delegates to the shared WordPress contract with `insecureDefault: true`,
 * which reproduces this builder's legacy bare-host behavior (`http://`) while
 * the MCP server defaults bare hosts to `https://` - one implementation, two
 * intentional presets.
 */
export function normalizeWpWebsiteUrl(website_url = "") {
  return normalizeWpSiteUrl(website_url, { insecureDefault: true });
}


/**
 * Normalize a raw WP REST "media" object into the flat shape used across the app.
 *
 * @param {object} media - Raw media object as returned by the WP `/media` endpoint.
 * @returns {{
 *   id:number, name:string, slug:string, date:string, modified:string,
 *   source_url:string, media_type:string, mime_type:string, author:number,
 *   meta:object, featured_media:number, comment_status:string, ping_status:string,
 *   template:string, fileUrl:string, url:string
 * }} Normalized media record.
 */
export function normalizeMedia(media) {
  return {
    id: media.id,
    name: media.title?.rendered,
    slug: media.slug,
    date: media.date,
    modified: media.modified,
    source_url: media.source_url,
    media_type: media.media_type,
    mime_type: media.mime_type,
    author: media.author,
    meta: media.meta,
    featured_media: media.featured_media,
    comment_status: media.comment_status,
    ping_status: media.ping_status,
    template: media.template,
    fileUrl: media.source_url,
    url: media.source_url,
  };
}

/**
 * Upload a single file to the WP media library, optionally skipping the upload
 * if a media item with the same slug already exists.
 *
 * @param {object} options
 * @param {File} options.file - File to upload.
 * @param {number} options.projectId - Local project id (used to look up WP connection meta).
 * @param {boolean} [options.check_before_upload=true] - If true, checks for an existing media item by slug first and returns it instead of re-uploading.
 * @returns {Promise<object>} Normalized media record for the uploaded (or pre-existing) file, or `{}` if the file was empty.
 * @throws {Error} If `projectId` is missing, or the upload request fails.
 */
export async function wp_upload_file({
  file,
  projectId,
  check_before_upload = true,
}) {
  if (!projectId) {
    throw new Error(`Project id not founded in : uploadFile`);
  }

  if (!file || file.size === 0) {
    console.error("File is empty — nothing to upload");
    return {};
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;
  if (check_before_upload) {
    const isExist = await wp_get({
      endpoint: "media",
      projectId,
      params: { slug: file.name.replaceAll(".", "-") },
    });

    if (isArray(isExist) && Boolean(isExist.length)) {
      console.warn(`File ${file.name} already exist`, isExist);

      return normalizeMedia(isExist[0]);
    }
  }
  const formData = new FormData();
  formData.append("file", file);
  formData.append("title", file.name);
  formData.append("slug", fileNameToMediaSlug(file.name));
  // formData.append("meta", JSON.stringify({ inf_meta: {} }));

  formData.append(
    "mime_type",
    getUploadMimeType(file.name, mime.getType(file.name)),
  );

  const response = await fetch(`${createWebsiteLink(wp_meta)}/media`, {
    method: "POST",
    headers: {
      Authorization: createWpToken(wp_meta),
      // "Content-Disposition": `form-data; filename="${file.name}"`,
      // "Content-Type": file.type || "application/octet-stream",
      // Slug: file.name,
    },
    body: formData, // RAW FILE — not FormData
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Upload failed:", response.status, errorText, file.name);
    throw new Error(
      `Failed to upload ${file.name}: ${response.status} ${errorText}`,
    );
  }

  const media = await response.json();

  console.log("Uploaded:", media, media.id, media.source_url);

  //   return Object.fromEntries(['id' , 'name' , 'date' , 'modified'])
  return {
    id: media.id,
    name: media.title.rendered,
    date: media.data,
    modified: media.modified,
    source_url: media.source_url,
    slug: media.slug,
    meta: media.meta,
    media_type: media.media_type,
    mime_type: media.mime_type,
    author: media.author,
    featured_media: media.featured_media,
    comment_status: media.comment_status,
    ping_status: media.ping_status,
    template: media.template,
    url: media.source_url,
  };
}

/**
 * Fetch a single media item by id and normalize it.
 *
 * @param {object} options
 * @param {number} options.mediaId
 * @param {number} options.projectId
 * @returns {Promise<object>} Normalized media record.
 * @throws {Error} If `mediaId`/`projectId` are missing, or the request fails.
 */
export async function wp_get_media({ mediaId, projectId }) {
  if (!(mediaId && projectId)) {
    throw new Error(`Media id or project id missing`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}/media/${mediaId}`,
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to get media ${mediaId}`);
  }

  const media = await response.json();
  return normalizeMedia(media);
}

/**
 * Fetch a media item's underlying asset bytes as a Blob via the custom
 * `infinitely/v1/asset` endpoint (bypasses the CDN/source_url).
 *
 * @param {object} options
 * @param {number} [options.mediaId] - Optional; narrows the initial `/media` lookup.
 * @param {number} options.projectId
 * @param {object} [options.params={}] - Extra query params for the initial `/media` list request.
 * @returns {Promise<Blob>} Raw asset blob.
 * @throws {Error} If `projectId` is missing or the initial media lookup fails.
 */
export async function wp_get_media_as_blob({
  mediaId,
  projectId,
  params = {},
}) {
  if (!projectId) {
    throw new Error(`Media id or project id missing`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;
  const paramsQ = toQueryParams(params);

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}/media${mediaId ? `/${mediaId}` : ""}${
      paramsQ ? `?${paramsQ}` : ""
    }`,
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to get media ${mediaId}`);
  }

  const media = await response.json();
  const mediaCnfg = normalizeMedia(media[0]);
  const res = await fetch(
    `${createWebsiteLink(
      wp_meta,
      `infinitely/v1/asset?slug=${mediaCnfg.slug}`,
    )}`,
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const blob = await res.blob();
  console.log("wp get blob : ", res, blob);
  return blob;
}

/**
 * Fetch a media asset's bytes by slug and wrap them back into a `File`
 * (preserving the original filename and inferred mime type).
 *
 * @param {object} options
 * @param {{slug:string, source_url:string}} options.media - Normalized media record (at least `slug` + `source_url`).
 * @param {number} options.projectId
 * @returns {Promise<File>} The asset re-wrapped as a `File`.
 * @throws {Error} If `projectId` is missing.
 */
export async function wp_get_blob_media_by_slug({ media, projectId }) {
  if (!projectId) throw new Error("Project id missing");

  const mime = await import("mime");
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const res = await fetch(
    `${createWebsiteLink(wp_meta, `infinitely-api/v1/asset?slug=${media.slug}`)}`,
    { headers: { Authorization: createWpToken(wp_meta) } },
  );

  const json = await res.json();

  if (!json.success) {
    throw new Error(json.error || "Failed to fetch asset");
  }

  // 🔥 Decode base64 string back into a proper File/Blob
  const binaryString = atob(json.data);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const fileName = media.source_url.split("/").pop();
  const blob = new File([bytes], fileName, {
    type: getUploadMimeType(
      media.source_url,
      json.mime || media.mime_type || mime.getType(media.source_url),
    ),
  });

  return blob;
}

/**
 * Update a media item's fields (title, meta, etc.) via `POST /media/:id`.
 *
 * @param {object} options
 * @param {number} options.mediaId
 * @param {number} options.projectId
 * @param {object} [options.body={}] - Partial WP media fields to update.
 * @returns {Promise<object>} Normalized media record after update.
 * @throws {Error} If ids are missing or the request fails.
 */
export async function wp_update_media({ mediaId, projectId, body = {} }) {
  if (!(mediaId && projectId)) {
    throw new Error(`Media id or project id missing`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}/media/${mediaId}`,
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to update media ${mediaId}`);
  }

  const media = await response.json();
  return normalizeMedia(media);
}

/**
 * Push updated file *contents* (not new uploads) to existing media assets via
 * the custom `media/update-content` endpoint. Optionally verifies each file
 * already exists (by slug) first, uploading it instead if it doesn't.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {File[]|Object.<string, string>} [options.files={}] - Either an array of `File`s (used with `check_exist`) or a map of `mediaId -> content` string.
 * @param {boolean} [options.check_exist=false] - When `files` is a `File[]`, look up each by slug first; upload if missing, otherwise queue its text content for the update-content call.
 * @returns {Promise<object>} Parsed JSON response from `media/update-content`.
 * @throws {Error} If `wp_get_media_by_slugs` doesn't return a plain object, or the update request fails.
 */
export async function wp_update_media_files({
  projectId,
  files = {},
  check_exist = false,
}) {
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;
  let f_content = {};
  // const form = new FormData();
  // form.append("file", file);

  if (check_exist && isArray(files)) {
    const isAllFilesType = files.every((file) => file instanceof File);
    if (isAllFilesType) {
      const slugs = files.map((file) => file.name.replaceAll(".", "-"));
      const files_meta = await wp_get_media_by_slugs({
        projectId,
        slugs,
      });

      if (isPlainObject(files_meta)) {
        for (const [slug, file_meta] of Object.entries(files_meta)) {
          const file = files.find(
            (file) =>
              slug.toLowerCase() ===
              file.name.replaceAll(".", "-").toLowerCase(),
          );
          console.log("file is : ", file, slug, files);

          if (file_meta.is_exist) {
            f_content[file_meta.id] = await file.text();
            if (!f_content[file_meta.id]) {
              throw new Error(
                `f_content[file_meta.id] is ${f_content[file_meta.id]}`,
              );
            }
          } else {
            await wp_upload_file({
              projectId,
              file,
            });
          }
        }
      } else {
        throw new Error(
          `Files meta is not plain object wp_get_media_by_slugs & in wp_update_media_files`,
        );
      }
    }
  }

  const response = await fetch(
    `${createWebsiteLink(wp_meta, `infinitely-api/v1/media/update-content`)}`,
    {
      method: "POST", // WP uses POST for update
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        files_content: Object.keys(f_content).length ? f_content : files,
      }),
    },
  );

  const json = await response.json();
  console.log(`update-content : `, json);

  if (!response.ok) {
    throw new Error("Failed to update media");
  }

  return json;
}

// /**
//  * Upload several files at once as `multipart/form-data`, keying each part by
//  * its slugified filename (`files[<slug>]`).
//  *
//  * @param {{projectId: number, files: File[] , wp_meta_init : import("@/helpers/types").Wp_Meta}} options
//  * @returns {Promise<object>} Parsed JSON `{ files: {...} }` response from `media/upload`.
//  * @throws {Error} If `projectId` is missing, any item in `files` isn't a `File`, or the request fails.
//  */
// export async function wp_upload_multiple_files({
//   projectId,
//   files = [],
//   wp_meta_init,
// }) {
//   if (!projectId && !isPlainObject(wp_meta_init)) {
//     throw new Error(`Project id missing`);
//   }

//   if (files.some((file) => !(file instanceof File))) {
//     throw new Error(`Files are not files`);
//   }

//   const mime = await (await import("mime")).default;

//   // files = files.map(file => {
//   //   const newFile =
//   //     new File([file], fileNameToMediaSlug(file.name), { type: mime.getType(file.name) })
//   //   return newFile
//   // })

//   const formData = new FormData();
//   // fileNameToMediaSlug(file.name)
//   for (const file of files) {
//     const slug = fileNameToMediaSlug(file.name);

//     const ext = file.name.split(".").pop(); // js / css
//     const wpFileName = `${slug}.${ext}`; // global-js.js

//     const newFile = new File([file], wpFileName, {
//       type: mime.getType(file.name),
//     });

//     formData.append(`files[${slug}]`, newFile);

//     // let fileName = file.name.split(".");
//     // fileName.pop();
//     // let ext = mime.getExtension(file.type);
//     // let type = mime.getType(file.name);
//     // if (!(type && ext)) {
//     //   throw new Error(`File type or extension is not valid`);
//     // }

//     // if (!ext && type) {
//     //   ext = mime.getExtension(type);
//     // }

//     // if (!type && ext) {
//     //   type = mime.getType(ext);
//     // }

//     // let slug = fileNameToMediaSlug(fileName.join("."));
//     // fileName = `${slug}.${ext}`;

//     // const newFile =
//     //   new File([file], fileName, { type: type });
//     // formData.append(`files[${slug}]`, newFile);
//   }

//   const projectData = projectId && await db.projects.get(+projectId);
//   const wp_meta = projectData?.wp_meta || wp_meta_init;
//   const response = await fetch(
//     `${createWebsiteLink(wp_meta, `infinitely-api/v1/media/upload`)}`,
//     {
//       method: "POST",
//       headers: {
//         Authorization: createWpToken(wp_meta),
//       },
//       body: formData,
//       credentials: "include",
//     },
//   );

//   console.log(`media/upload : `, response , response.text());

//   return ;
//   if (!response.ok) {
//     console.error(response.statusText + ` ${response.status} ` || "Failed to update media");

//     throw new Error(response.statusText + ` ${response.status} ` || "Failed to update media");
//   }
//   const json = await response.json();

//   if (isPlainObject(json.files)) {
//     Object.values(json.files).map(normalizeMedia);
//   }

//   return json;
// }

/**
 * Upload several files at once with dynamic .htaccess limit management.
 *
 * Flow:
 * 1. POST /upload/prepare → raises PHP limits in .htaccess
 * 2. POST /media/upload → uploads files (now accepts large files)
 * 3. POST /upload/restore → restores original .htaccess
 *
 * @param {{projectId: number, files: File[], wp_meta_init?: import("@/helpers/types").Wp_Meta}} options
 * @returns {Promise<object>} Parsed JSON `{ files: {...} }` response from `media/upload`.
 * @throws {Error} If `projectId` is missing, any item in `files` isn't a `File`, or the request fails.
 */
export async function wp_upload_multiple_files({
  projectId,
  files = [],
  wp_meta_init,
}) {
  if (!projectId && !isPlainObject(wp_meta_init)) {
    throw new Error(`Project id missing`);
  }

  if (files.some((file) => !(file instanceof File))) {
    throw new Error(`Files are not files`);
  }

  const mime = await (await import("mime")).default;

  // Build FormData
  const formData = new FormData();
  let totalBytes = 0;

  for (const file of files) {
    const slug = fileNameToMediaSlug(file.name);
    const ext = file.name.split(".").pop();
    const wpFileName = `${slug}.${ext}`;

    const newFile = new File([file], wpFileName, {
      type: getUploadMimeType(file.name, mime.getType(file.name), file.type),
    });

    formData.append(`files[${slug}]`, newFile);
    totalBytes += file.size;
  }

  const projectData = projectId && (await db.projects.get(+projectId));
  const wp_meta = projectData?.wp_meta || wp_meta_init;
  const token = createWpToken(wp_meta);

  // ── Step 1: PREPARE — raise PHP limits ──
  console.log(
    `Preparing upload limits: ${files.length} files, ${totalBytes} bytes`,
  );

  const prepareRes = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/upload/prepare`),
    {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        total_bytes: totalBytes,
        files_count: files.length,
      }),
    },
  );

  if (!prepareRes.ok) {
    const errorText = await prepareRes.text();
    console.error(`Prepare failed:`, errorText);
    throw new Error(`Failed to prepare upload limits`);
  }

  const prepareJson = await prepareRes.json();
  console.log(`Upload limits prepared:`, prepareJson);

  // ── Step 2: UPLOAD files (with raised limits) ──
  let uploadResult;
  try {
    const response = await fetch(
      createWebsiteLink(wp_meta, `infinitely-api/v1/media/upload`),
      {
        method: "POST",
        headers: {
          Authorization: token,
        },
        body: formData,
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `Upload failed: ${response.status} ${response.statusText}`,
        errorText,
      );
      throw new Error(
        `Upload failed: ${response.status} ${response.statusText}`,
      );
    }

    try {
      uploadResult = await response.json();
    } catch (parseError) {
      const rawText = await response.clone().text();
      console.error(`Failed to parse JSON response:`, rawText);
      throw new Error(`Invalid JSON response from server`);
    }

    console.log(`media/upload response:`, uploadResult);

    // WordPress can return HTTP 200 while reporting per-file failures.
    // Surface the real server message instead of showing a false success.
    if (isPlainObject(uploadResult?.files)) {
      const failedUploads = Object.entries(uploadResult.files)
        .filter(([, media]) => media?.error)
        .map(([slug, media]) => `${slug}: ${media.error}`);

      if (failedUploads.length) {
        throw new Error(failedUploads.join("; "));
      }

      Object.entries(uploadResult.files).forEach(([slug, media]) => {
        if (media?.id || media?.source_url) {
          uploadResult.files[slug] = normalizeMedia(media);
        }
      });
    }
  } finally {
    // ── Step 3: RESTORE — always, even if upload failed ──
    console.log(`Restoring original .htaccess limits...`);

    try {
      const restoreRes = await fetch(
        createWebsiteLink(wp_meta, `infinitely-api/v1/upload/restore`),
        {
          method: "POST",
          headers: {
            Authorization: token,
          },
        },
      );

      if (!restoreRes.ok) {
        const errorText = await restoreRes.text();
        console.warn(`Restore failed (non-critical):`, errorText);
      } else {
        const restoreJson = await restoreRes.json();
        console.log(`Upload limits restored:`, restoreJson);
      }
    } catch (restoreError) {
      // Don't throw — restore failure shouldn't hide the upload result
      console.warn(`Restore error (non-critical):`, restoreError);
    }
  }

  return uploadResult;
}

/**
 * Look up media items (and whether they already exist) by an array of slugs.
 * Used to avoid re-uploading files that are already on the server.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {string[]} [options.slugs=[]]
 * @returns {Promise<Object.<string, {is_exist:boolean, id?:number}>>} Map of slug → existence/id info.
 * @throws {Error} If the request fails.
 */
export async function wp_get_media_by_slugs({ projectId, slugs = [] }) {
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;
  // const form = new FormData();
  // form.append("file", file);

  const response = await fetch(
    `${createWebsiteLink(wp_meta, `infinitely-api/v1/media/by-slugs`)}`,
    {
      method: "POST", // WP uses POST for update
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
        // ❌ DO NOT set Content-Type manually
      },
      body: JSON.stringify({
        slugs,
      }),
    },
  );

  const json = await response.json();
  console.log(`media-slugs : `, json);

  if (!response.ok) {
    throw new Error("Failed to update media");
  }

  return json;
}

/**
 * Fetch the actual *file content* of one or more media assets, keyed by slug.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {string[]} [options.slugs=[]]
 * @returns {Promise<Object.<string, {error:string , content?:string , url:string , slug:string}>>} Map of slug → file content.
 * @throws {Error} If the request fails.
 */
export async function wp_get_media_files_by_slugs({ projectId, slugs = [] }) {
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;
  // const form = new FormData();
  // form.append("file", file);

  const response = await fetch(
    `${createWebsiteLink(wp_meta, `infinitely-api/v1/media/get-media-files-by-slugs`)}`,
    {
      method: "POST", // WP uses POST for update
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
        // ❌ DO NOT set Content-Type manually
      },
      body: JSON.stringify({
        slugs,
      }),
    },
  );

  const json = await response.json();
  console.log(`media-slugs : `, json);

  if (!response.ok) {
    throw new Error("Failed to update media");
  }

  return json;
}

/**
 * Delete one or more media assets identified by slug.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {string[]} options.slugs
 * @returns {Promise<object>} Parsed JSON response from `media/delete-media-by-slugs`.
 * @throws {Error} If `projectId` or a non-empty `slugs` array is missing.
 */
export async function wp_delete_media_files_by_slugs({
  projectId,
  slugs = [],
}) {
  if (!(projectId && slugs.length)) {
    throw new Error(`slugs or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/media/delete-media-by-slugs`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        slugs,
      }),
    },
  );

  const json = await response.json();
  console.log("delete-media-by-slugs : ", json);
  return json;
}

/**
 * Update file contents for existing media assets, addressed by slug rather
 * than numeric media id (compare with {@link wp_update_media_files}).
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {Object.<string, string>} [options.files={}] - Map of slug → new file content.
 * @returns {Promise<object>} Parsed JSON response from `media/update-media-by-slugs`.
 * @throws {Error} If the request fails.
 */
export async function wp_update_media_files_by_slugs({
  projectId,
  files = {},
}) {
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta, `infinitely-api/v1/media/update-media-by-slugs`)}`,
    {
      method: "POST", // WP uses POST for update
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        files,
      }),
    },
  );

  const json = await response.json();
  console.log(`update-files-by-slugs : `, json);

  if (!response.ok) {
    throw new Error("Failed to update media");
  }

  return json;
}

/**
 * Permanently delete (force) a single media item by id.
 *
 * @param {object} options
 * @param {number} options.mediaId
 * @param {number} options.projectId
 * @returns {Promise<boolean>} `true` if WP confirms deletion.
 * @throws {Error} If ids are missing or the request fails.
 */
export async function wp_delete_media({ mediaId, projectId }) {
  if (!(mediaId && projectId)) {
    throw new Error(`Media id or project id missing`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}/media/${mediaId}?force=true`,
    {
      method: "DELETE",
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to delete media ${mediaId}`);
  }

  const result = await response.json();
  return result.deleted === true;
}

/**
 * Generic authenticated GET against any `wp/v2` (or other) REST endpoint.
 *
 * @param {object} options
 * @param {string} options.endpoint - Path segment appended after the base REST URL (e.g. `"pages"`, `"media"`).
 * @param {number} options.projectId
 * @param {object} [options.params={}] - Query params, serialized via `toQueryParams`.
 * @returns {import("@/helpers/types").WpPage[]} Parsed JSON response.
 * @throws {Error} If `projectId` or `endpoint` is missing.
 */
export async function wp_get({ endpoint, projectId, params = {} }) {
  if (!(projectId && endpoint)) {
    throw new Error(`Project id Or endpoint not founded in : uploadFile`);
  }
  const strParams = toQueryParams(params);
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}${endpoint ? `/${endpoint}` : ""}${
      strParams ? `?${strParams}` : ""
    }`,
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );
  const json = await response.json();
  console.log(`${endpoint} : `, json);
  return json;
}

/**
 * Recursively page through a REST collection endpoint, accumulating all
 * results in `self._wp_per_page_get_looper` until WP returns
 * `rest_post_invalid_page_number` (i.e. no more pages).
 *
 * @param {object} options
 * @param {string} options.endpoint
 * @param {number} options.projectId
 * @param {{per_page:number, page:number}} [options.params={per_page:100, page:1}] - Mutated in place across recursive calls.
 * @param {number} [options.per_page_increase=100] - Amount `per_page` grows by on each page (unusual — increases page *size*, not just page number).
 * @param {boolean} [options.isWorker=false] - If true, also `postMessage`s the accumulated results after each page (for use inside a Worker).
 * @param {(accumulated: any[]) => (void | Promise<void>)|string} [options.callback] - Called after each page with the results so far; may be a function or a string to be run via `functionFromString`.
 * @returns {Promise<any[]>} All accumulated items once pagination is exhausted.
 * @throws {Error} If `projectId` or `endpoint` is missing.
 */
export async function wp_per_page_get_looper({
  endpoint,
  projectId,
  params = { per_page: 100, page: 1 },
  per_page_increase = 100,
  isWorker = false,
  callback = () => {},
}) {
  if (!(projectId && endpoint)) {
    throw new Error(`Project id Or endpoint not founded in : uploadFile`);
  }
  if (!isArray(self._wp_per_page_get_looper)) {
    self._wp_per_page_get_looper = [];
  }

  const strParams = toQueryParams(params);
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}${endpoint ? `/${endpoint}` : ""}${
      strParams ? `?${strParams}` : ""
    }`,
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );
  const json = await response.json();
  console.log("response : ", response, json);

  if (
    response.status === 400 &&
    json.code === "rest_post_invalid_page_number"
  ) {
    const clone = cloneDeep(self._wp_per_page_get_looper || []);

    self._wp_per_page_get_looper = null;
    return clone;
  }

  self._wp_per_page_get_looper.push(...json);
  params.per_page += per_page_increase;
  params.page += 1;

  if (isFunction(callback)) {
    await callback?.(self._wp_per_page_get_looper || []);
  } else if (isString(callback)) {
    await functionFromString(callback, self._wp_per_page_get_looper || []);
  }

  if (isWorker) {
    self.postMessage({
      command: "wp_per_page_get_looper",
      props: self._wp_per_page_get_looper,
    });
  }

  return await wp_per_page_get_looper({
    endpoint,
    projectId,
    params,
    per_page_increase,
  });
  // return json;
}

/**
 * Fetch a single resource by id from a REST collection (e.g. `pages/:id`).
 *
 * Note: unlike most other `wp_*` calls here, this one does not send an
 * `Authorization` header.
 *
 * @param {object} options
 * @param {string} options.endpoint
 * @param {number|string} options.singleId
 * @param {number} options.projectId
 * @returns {Promise<object>} Parsed JSON resource.
 * @throws {Error} If `projectId` or `endpoint` is missing.
 */
export async function wp_get_single({ endpoint, singleId, projectId }) {
  if (!(projectId && endpoint)) {
    throw new Error(`Project id Or endpoint not founded in : uploadFile`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}/${endpoint}/${singleId}`,
  );
  if (!response.ok) {
    return {
      error: response.statusText,
      ok: false,
    };
  }
  const json = await response.json();
  console.log(`${endpoint} : `, json);
  return json;
}

/**
 * Create a new resource on a REST collection endpoint (`POST /:endpoint`).
 *
 * @param {object} options
 * @param {string} options.endpoint
 * @param {number} options.projectId
 * @param {object} [options.body={}] - Fields for the new resource.
 * @returns {Promise<object>} Parsed JSON of the created resource.
 * @throws {Error} If `projectId` or `endpoint` is missing.
 */
export async function wp_create_single({ endpoint, projectId, body = {} }) {
  if (!(projectId && endpoint)) {
    throw new Error(`Project id Or endpoint not founded in : uploadFile`);
  }
  console.log("body : ", JSON.stringify(body));

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(`${createWebsiteLink(wp_meta)}/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: createWpToken(wp_meta),
    },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  console.log(`${endpoint} : `, json);
  return json;
}

/**
 * Update an existing resource by id on a REST collection endpoint.
 *
 * @param {object} options
 * @param {string} options.endpoint
 * @param {number|string} options.singleId
 * @param {number} options.projectId
 * @param {string} [options.method="POST"] - HTTP method to use (WP typically accepts `POST` for updates).
 * @param {object} [options.body={}] - Fields to update.
 * @returns {Promise<object>} Parsed JSON of the updated resource.
 * @throws {Error} If `projectId` or `endpoint` is missing.
 */
export async function wp_update_single({
  endpoint,
  singleId,
  projectId,
  method = "POST",
  body = {},
}) {
  if (!(projectId && endpoint)) {
    throw new Error(`Project id Or endpoint not founded in : uploadFile`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}/${endpoint}/${singleId}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: createWpToken(wp_meta),
      },
      body: JSON.stringify(body),
    },
  );
  console.log(`${endpoint} : `, response);
  const json = await response.json();
  console.log(`${endpoint} : `, json);
  return json;
}

/**
 * Delete a resource by id on a REST collection endpoint.
 *
 * Note: the HTTP method string `"Delete"` is passed as-is; most fetch
 * implementations/servers treat this case-insensitively, but consider
 * normalizing to `"DELETE"` if you see unexpected behavior.
 *
 * @param {object} options
 * @param {string} options.endpoint
 * @param {number|string} options.singleId
 * @param {number} options.projectId
 * @returns {Promise<object>} Parsed JSON response.
 * @throws {Error} If `projectId` or `endpoint` is missing.
 */
export async function wp_delete_single({
  endpoint,
  singleId,
  projectId,
  //   body = {},
}) {
  if (!(projectId && endpoint)) {
    throw new Error(`Project id Or endpoint not founded in : uploadFile`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta)}/${endpoint}/${singleId}`,
    {
      method: "Delete",
      headers: {
        //  'Content-Type': 'application/json',
        Authorization: createWpToken(wp_meta),
      },
      //   body: JSON.stringify(body),
    },
  );
  const json = await response.json();
  console.log(`${endpoint} : `, json);
  return json;
}

/**
 * Read one or more files from the site's editor filesystem via the custom
 * `infinitely-api/v1/editor/read` endpoint.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {object} [options.files={}] - Descriptor of which files/paths to read (shape defined by the WP-side handler).
 * @returns {Promise<object>} Parsed JSON containing the requested file contents.
 * @throws {Error} If `projectId` is missing.
 */
export async function wp_read_files({ projectId, files = {} }) {
  if (!projectId) {
    throw new Error(`Project id Or endpoint not founded in : uploadFile`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta, `infinitely-api/v1/editor/read`)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: createWpToken(wp_meta),
      },
      body: JSON.stringify({ files }),
    },
  );
  const json = await response.json();
  console.log(`readed files res : `, json);
  return json;
}

/**
 * Write one or more files to the site's editor filesystem via the custom
 * `infinitley-api/v1/editor/write` endpoint.
 *
 * Note: the endpoint path here is `infinitley-api` (typo'd, missing the "e"),
 * unlike the rest of this file's `infinitely-api` endpoints — verify this is
 * intentional/matches the PHP route before relying on it.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {object} [options.files={}] - Map of path → content to write.
 * @returns {Promise<object>} Parsed JSON write result.
 * @throws {Error} If `projectId` is missing.
 */
export async function wp_write_files({ projectId, files = {} }) {
  if (!projectId) {
    throw new Error(`Project id Or endpoint not founded in : uploadFile`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    `${createWebsiteLink(wp_meta, `infinitley-api/v1/editor/write`)}`,
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ files }),
    },
  );
  const json = await response.json();
  console.log(`writed files res : `, json);
  return json;
}

/**
 * Establish/verify a connection to a WordPress site using username + app
 * password, via the custom `infinitely-api/v1/connect` endpoint. This call
 * is unauthenticated (credentials are sent in the body, not as a header),
 * since no token exists yet.
 *
 * @param {object} options
 * @param {string} options.username
 * @param {string} options.password
 * @param {string} [options.website_url=""] - Bare host (no protocol), e.g. `"example.com"`.
 * @returns {Promise<object>} Parsed JSON connection result (site info / token, per the PHP handler).
 * @throws {Error} If `username`, `password`, or `website_url` is missing.
 */
export async function wp_connect({ username, password, website_url = "" }) {
  if (!(username && password && website_url)) {
    throw new Error(`Wordpress meta data is missed`);
  }
  console.log(
    "url :",
    `https://${website_url.replace(/http(\s)?\:\/\//gi, "")}`,
  );

  const response = await fetch(
    `${website_url}/wp-json/infinitely-api/v1/connect`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, password }),
    },
  );
  const json = await response.json();
  console.log(`connected  : `, json);
  return json;
}

/**
 * Select a WP page to load into the editor.
 *
 * @remarks
 * **Likely bug:** `wp_get_single(...)` is `async` but is called here without
 * `await`, so `page` is a `Promise`, not the resolved page object — the
 * subsequent `isNumber(page.id)` check will always be `false` and this
 * function never returns anything. Fix by awaiting `wp_get_single` before
 * reading `.id`, and by actually returning/using the result.
 *
 * @param {number|string} pageId
 * @param {number} projectId
 * @returns {Promise<void>} Currently always resolves to `undefined` (see remarks).
 * @throws {Error} If `pageId` or `projectId` is missing.
 */
export async function wp_select_page_to_edite(pageId, projectId) {
  if (!(pageId && projectId)) {
    throw new Error(`Page id or project id not founded`);
  }
  /**
   * @type {import('@/helpers/types').WpPage}
   */
  const page = wp_get_single({
    endpoint: "pages",
    singleId: pageId,
    projectId,
  });

  if (isNumber(page.id)) {
  }
}

/**
 * Fetch a single named WP option via the custom `infinitely-api/v1/option/:name` endpoint.
 *
 * @param {object} options
 * @param {string} options.optionName
 * @param {number} [options.projectId] - Provide either this or `wp_meta_data`.
 * @param {import('@/helpers/types').Wp_Meta} [options.wp_meta_data] - Connection meta to use directly, bypassing the local project lookup.
 * @returns {Promise<any>} The option's value, per the PHP handler's response shape.
 * @throws {Error} If `optionName` is missing, or neither `projectId` nor `wp_meta_data` is provided.
 */
export async function wp_get_option({ optionName, projectId, wp_meta_data }) {
  if (!(optionName && (projectId || wp_meta_data))) {
    throw new Error(`Page id or project id not founded`);
  }
  const projectData = projectId ? await db.projects.get(+projectId) : null;
  const wp_meta = projectData ? projectData.wp_meta : wp_meta_data;

  const response = await fetch(
    `${createWebsiteLink(wp_meta, `infinitely-api/v1/option/${optionName}`)}`,
    {
      headers: {
        Authorization: createWpToken(wp_meta_data || wp_meta),
      },
    },
  );
  const json = await response.json();
  if (!response.ok) {
    throw new Error(
      `Config request failed: ${response.status} ${
        json?.message || json?.code || ""
      }`.trim(),
    );
  }
  return json;
}

/**
 * Create a new WP option.
 *
 * @param {object} options
 * @param {string} options.optionName
 * @param {any} options.value
 * @param {boolean} [options.autoload=false]
 * @param {number} [options.projectId] - Provide either this or `wp_meta_data`.
 * @param {import('@/helpers/types').Wp_Meta} [options.wp_meta_data]
 * @returns {Promise<object>} Parsed JSON creation result.
 * @throws {Error} If `optionName` is missing, or neither `projectId` nor `wp_meta_data` is provided.
 */
export async function wp_create_option({
  optionName,
  value,
  autoload = false,
  projectId,
  wp_meta_data,
}) {
  if (!(optionName && (projectId || wp_meta_data))) {
    throw new Error(`Page id or project id not founded`);
  }

  const projectData = projectId ? await db.projects.get(+projectId) : null;
  const wp_meta = projectData ? projectData.wp_meta : wp_meta_data;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/option`),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: createWpToken(wp_meta),
      },
      body: JSON.stringify({
        name: optionName,
        value,
        autoload,
      }),
    },
  );

  const json = await response.json();
  console.log("option created : ", json);
  return json;
}

/**
 * Update an existing WP option's value.
 *
 * @param {object} options
 * @param {string} options.optionName
 * @param {any} options.value
 * @param {number} options.projectId
 * @param {boolean} [options.merge=false] - If true, ask the server to shallow-merge `value` into the existing option instead of replacing it.
 * @param {import("@/helpers/types").Wp_Meta} options.wp_meta_init
 * @returns {Promise<object>} Parsed JSON update result.
 * @throws {Error} If `optionName` or `projectId` is missing.
 */
export async function wp_update_option({
  optionName,
  value,
  projectId,
  merge = false,
  wp_meta_init,
}) {
  if (!(optionName && (projectId || isPlainObject(wp_meta_init)))) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = projectId && (await db.projects.get(+projectId));
  const wp_meta = projectData?.wp_meta || wp_meta_init;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/option`),
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: createWpToken(wp_meta),
      },
      body: JSON.stringify({
        name: optionName,
        value,
        merge,
      }),
    },
  );

  const json = await response.json();
  console.log("option updated : ", json);
  return json;
}

/**
 * Delete a WP option by name.
 *
 * @param {object} options
 * @param {string} options.optionName
 * @param {number} options.projectId
 * @returns {Promise<object>} Parsed JSON deletion result.
 * @throws {Error} If `optionName` or `projectId` is missing.
 */
export async function wp_delete_option({ optionName, projectId }) {
  if (!(optionName && projectId)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/option/${optionName}`),
    {
      method: "DELETE",
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const json = await response.json();
  console.log("option deleted : ", json);
  return json;
}

/**
 * Fetch the rendered header/footer markup for a given post, via the custom
 * `infinitely-api/v1/header-footer` endpoint.
 *
 * @param {object} options
 * @param {number|string} options.post_id
 * @param {string} options.post_type
 * @param {number} options.projectId
 * @param {string|boolean} options.save_state - Server-defined flag indicating render/save context (truthy required — see guard clause).
 * @returns {Promise<object>} Parsed JSON with rendered header/footer content.
 * @throws {Error} If any of `post_id`, `post_type`, `projectId`, `save_state` is missing/falsy.
 */
export async function wp_get_header_footer({
  post_id,
  post_type,
  projectId,
  save_state,
}) {
  if (!(post_id && post_type && projectId && save_state)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/header-footer?post_id=${post_id}&post_type=${post_type}&save_state=${save_state}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const json = await response.json();
  if (!response.ok) {
    throw new Error(
      `Header/footer request failed: ${response.status} ${
        json?.message || json?.code || ""
      }`.trim(),
    );
  }
  return json;
}

/**
 * Render a saved template (identified by id + slug) to markup, via the
 * custom `infinitely-api/v1/render-template` endpoint.
 *
 * @param {object} options
 * @param {number|string} options.template_id
 * @param {string} options.template_slug
 * @param {number} options.projectId
 * @param {string|boolean} options.save_state
 * @returns {Promise<object>} Parsed JSON with rendered template content.
 * @throws {Error} If any required field is missing/falsy.
 */
export async function wp_inf_render_template({
  template_id,
  template_slug,
  projectId,
  save_state,
}) {
  if (!(template_id && template_slug && projectId && save_state)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/render-template?template_id=${template_id}&template_slug=${template_slug}&save_state=${save_state}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const json = await response.json();
  console.log("option deleted : ", json);
  return json;
}

/**
 * Render the *token* form (unresolved dynamic placeholders) of an Infinitely
 * template for a given post, via `render-inf-components-template-tokens`.
 *
 * @param {object} options
 * @param {number|string} options.post_id
 * @param {string} options.post_type
 * @param {number} options.projectId
 * @param {string|boolean} options.save_state
 * @returns {Promise<object>} Parsed JSON with tokenized template content.
 * @throws {Error} If any required field is missing/falsy.
 */
export async function wp_inf_render_template_tokens({
  post_id,
  post_type,
  projectId,
  save_state,
}) {
  if (!(post_id && post_type && projectId && save_state)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/render-inf-components-template-tokens?post_id=${post_id}&post_type=${post_type}&save_state=${save_state}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const json = await response.json();
  console.log("option deleted : ", json);
  return json;
}

/**
 * Render a post's Infinitely components to final markup, via
 * `render-inf-components`.
 *
 * @param {object} options
 * @param {number|string} options.post_id
 * @param {string} options.post_type
 * @param {number} options.projectId
 * @param {string|boolean} options.save_state
 * @returns {Promise<object>} Parsed JSON with rendered components content.
 * @throws {Error} If any required field is missing/falsy.
 */
export async function wp_inf_render_components({
  post_id,
  post_type,
  projectId,
  save_state,
}) {
  if (!(post_id && post_type && projectId && save_state)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/render-inf-components?post_id=${post_id}&post_type=${post_type}&save_state=${save_state}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const json = await response.json();
  console.log("option deleted : ", json);
  return json;
}

/**
 * Render one WordPress shortcode for the builder canvas.
 *
 * Uses the main plugin's `get-shortcode` endpoint and returns the complete
 * rendered response as a single HTML string. No CSS/JS splitting is done here.
 *
 * @param {object} options
 * @param {string} options.shortcode Raw shortcode string.
 * @param {number} options.projectId
 * @param {number|string} [options.post_id]
 * @param {string} [options.post_type]
 * @param {string} [options.save_state]
 * @returns {Promise<object>} { success, shortcode, html }
 */
export async function wp_render_shortcode({
  shortcode,
  projectId,
  post_id,
  post_type,
  save_state = "saved",
}) {
  if (!shortcode || !projectId) {
    throw new Error(`Shortcode or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData?.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/get-shortcode`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        shortcode,
        post_id,
        post_type,
        save_state,
      }),
    },
  );

  const json = await response.json().catch(() => ({}));

  if (!response.ok || json?.success === false) {
    const message =
      json?.error?.message ||
      json?.message ||
      `Shortcode render failed (${response.status})`;

    throw new Error(message);
  }

  return json;
}

/**
 * Render the tokenized form of a post's Infinitely components, via
 * `render-inf-components-tokens`.
 *
 * @param {object} options
 * @param {number|string} options.post_id
 * @param {string} options.post_type
 * @param {number} options.projectId
 * @param {string|boolean} options.save_state
 * @returns {Promise<object>} Parsed JSON with tokenized components content.
 * @throws {Error} If any required field is missing/falsy.
 */
export async function wp_inf_render_components_tokens({
  post_id,
  post_type,
  projectId,
  save_state,
}) {
  if (!(post_id && post_type && projectId && save_state)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/render-inf-components-tokens?post_id=${post_id}&post_type=${post_type}&save_state=${save_state}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const json = await response.json();
  console.log("option deleted : ", json);
  return json;
}

/**
 * Fetch a single named post-meta value.
 *
 * @param {object} options
 * @param {number|string} options.post_id
 * @param {string} options.post_type
 * @param {string} options.meta_key
 * @param {number} options.projectId
 * @returns {Promise<any>} The meta value, per the PHP handler's response shape.
 * @throws {Error} If any required field is missing/falsy.
 */
export async function wp_get_meta({ post_id, post_type, meta_key, projectId }) {
  if (!(post_id && post_type && projectId && meta_key)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/meta/get?post_id=${post_id}&post_type=${post_type}&meta_key=${meta_key}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const json = await response.json();
  console.log("option deleted : ", json);
  return json;
}

/**
 * Update (or merge into) a single named post-meta value.
 *
 * @param {object} options
 * @param {number|string} options.post_id
 * @param {string} options.post_type
 * @param {string} options.meta_key
 * @param {any} [options.meta_value={}]
 * @param {number} options.projectId
 * @param {boolean} [options.merge=false] - If true, ask the server to merge `meta_value` into the existing meta instead of replacing it.
 * @returns {Promise<object>} Parsed JSON update result.
 * @throws {Error} If `post_id`, `post_type`, `projectId`, or `meta_key` is missing.
 */
export async function wp_update_meta({
  post_id,
  post_type,
  meta_key,
  meta_value = {},
  projectId,
  merge = false,
}) {
  if (!(post_id && post_type && projectId && meta_key)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/meta/update`),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: createWpToken(wp_meta),
      },
      body: JSON.stringify({ meta_value, meta_key, post_id, post_type, merge }),
    },
  );

  const json = await response.json();
  console.log("option deleted : ", json);
  return json;
}

/**
 * Fetch every post across post types that carries Infinitely-specific meta
 * (`inf_meta`), used as the basis for cleanup passes (motions/interactions).
 *
 * @param {object} options
 * @param {number} options.projectId
 * @returns {Promise<import("@/helpers/types").WpPage[]>} Array of posts, each expected to include an `inf_meta` field.
 * @throws {Error} If `projectId` is missing.
 */
export async function wp_get_posts_with_inf_meta({ projectId }) {
  if (!projectId) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData?.wp_meta || {};

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/posts-with-inf-meta`),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
      },
    },
  );

  const json = await response.json();
  console.log("posts-with-inf-meta : ", json);
  return json;
}

/**
 * Garbage-collect the project's stored GSAP `motions` map: walks every post's
 * `inf_meta` (both `before_save` and `saved` states) to mark motions/instances
 * still in use, then deletes anything left unmarked. Mutates and returns the
 * in-memory `motions` object from Dexie (does not persist the change itself —
 * callers are expected to save it back if needed).
 *
 * @param {object} options
 * @param {number} options.projectId
 * @returns {Promise<object>} The cleaned `motions` map.
 * @throws {Error} If `projectId` is missing.
 */
export async function wp_clean_motions({ projectId }) {
  if (!projectId) {
    throw new Error(`Project id is undefined`);
  }

  // try {
  const posts = await wp_get_posts_with_inf_meta({ projectId });
  const motions = await (await db.projects.get(projectId)).motions;
  if (isArray(posts)) {
    for (const post of posts) {
      if (!post.inf_meta) {
        console.warn(post, `this post is not have inf_meta!!!!`);
        continue;
      }

      loopOnInfMetaMotionsData({
        inf_meta: post.inf_meta,
        motions,
        key: "before_save",
      });

      loopOnInfMetaMotionsData({
        inf_meta: post.inf_meta,
        motions,
        key: "saved",
      });
    }
    const clonedMotions = structuredClone(motions);
    for (const id in clonedMotions) {
      const motion = clonedMotions[id];
      if (!motion?.used) {
        delete motions[id];
        continue;
      }
      delete motions[id].used;

      if (isPlainObject(motion.instances)) {
        for (const instanceId in motion.instances) {
          const instance = motion.instances[instanceId];
          if (!instance?.used) {
            delete motions[id].instances[instanceId];
            continue;
          }
          delete motions[id].instances[instanceId].used;
        }
      }
    }
    console.log("cleaned wp motions : ", motions);
  }

  return motions;
  // } catch (error) {
  //   throw new Error(error.message);
  // }
}

/**
 * Garbage-collect the project's stored `interactions` map, mirroring
 * {@link wp_clean_motions} but for interactions (which are stored as arrays
 * keyed by id rather than single objects).
 *
 * @param {object} options
 * @param {number} options.projectId
 * @returns {Promise<object>} The cleaned `interactions` map.
 * @throws {Error} If `projectId` is missing.
 */
export async function wp_clean_interactions({ projectId }) {
  if (!projectId) {
    throw new Error(`Project id is undefined`);
  }

  // try {
  const posts = await wp_get_posts_with_inf_meta({ projectId });
  const interactions = await (await db.projects.get(projectId)).interactions;
  if (isArray(posts)) {
    for (const post of posts) {
      if (!post.inf_meta) {
        console.warn(post, `this post is not have inf_meta!!!!`);
        continue;
      }

      loopOnInfMetaInteractionsData({
        inf_meta: post.inf_meta,
        interactions,
        key: "before_save",
      });

      loopOnInfMetaInteractionsData({
        inf_meta: post.inf_meta,
        interactions,
        key: "saved",
      });
    }

    const cloneInteractions = structuredClone(interactions);
    for (const [id, interaction] of Object.entries(cloneInteractions)) {
      for (const [index, interactionItem] of Object.entries(interaction)) {
        if (!interactionItem.used) {
          interactions[id].splice(+index, 1);
          continue;
        }

        if (isPlainObject(interactionItem.instances)) {
          for (const [instance_id, instance] of Object.entries(
            interactionItem.instances,
          )) {
            if (!instance.used) {
              delete interactions[id][+index].instances[instance_id];
              continue;
            }
            delete interactions[id][+index].instances[instance_id].used;
          }
        }

        delete interactions[id][+index].used;
      }

      !interactions[id].length && delete interactions[id];
    }
  }

  return interactions;
}

/**
 * Same cleanup as {@link wp_clean_motions}, but scoped to a single in-memory
 * HTML tree (`html`) rather than fetching every post from the server — useful
 * right before saving the *current* post, without a round trip.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {import('@/helpers/types').JSONComponent[]} [options.html=[]] - The current page's component tree to scan for motion usage.
 * @returns {Promise<object>} The cleaned `motions` map.
 * @throws {Error} If `projectId` is missing.
 */
export async function wp_clean_current_post_motions({ projectId, html = [] }) {
  if (!projectId) {
    throw new Error(`Project id is undefined`);
  }

  // try {
  const dummy_meta = { before_save: html };
  const motions = await (await db.projects.get(projectId)).motions;
  loopOnInfMetaMotionsData({
    inf_meta: dummy_meta,
    motions,
    key: "before_save",
  });
  const clonedMotions = structuredClone(motions);
  for (const id in clonedMotions) {
    const motion = clonedMotions[id];
    if (!motion?.used) {
      delete motions[id];
      continue;
    }
    delete motions[id].used;

    if (isPlainObject(motion.instances)) {
      for (const instanceId in motion.instances) {
        const instance = motion.instances[instanceId];
        if (!instance?.used) {
          delete motions[id].instances[instanceId];
          continue;
        }
        delete motions[id].instances[instanceId].used;
      }
    }
  }
  console.log("cleaned wp motions : ", motions);
  return motions;
  // } catch (error) {
  //   throw new Error(error.message);
  // }
}

/**
 * Build and upload the site's global header scripts, body scripts, fonts
 * CSS, Infinitely base CSS, and (optionally) Tailwind global-rules CSS as a
 * single batch of media files — effectively a full "rebuild global assets"
 * operation, driven by the project's current settings.
 *
 * @param {object} options
 * @param {{
 *   id: number,
 *   projectSetting: import('@/helpers/types').ProjectSetting,
 *   projectData: import('@/helpers/types').WpProject,
 *   app_type: string,
 *   global: {css: string, js: string},
 *   wp_meta: {website_url: string, username: string, password: string, app_password: string}
 *   update_project_config: boolean
 * }} options.data
 */
export async function wp_update_main_global_files({ data }) {
  const id = data.id;
  const projecdData = await db.projects.get(+id);
  const projectSettingsFromDB = projecdData.projectSetting;
  const allFiles = [];
  const attributes = {};
  // if (
  //   JSON.stringify(projectSettingsFromDB) ===
  //   JSON.stringify(data.projectSetting)
  // )
  //   return;
  const { minify_sync } = await import("terser");
  const { minify } = await import("csso");
  const mainHeaderScripts = await Promise.all(
    buildWpHeaderScripts({
      projectSetting: data.projectSetting,
    }).map(async (item) => {
      const blob = await (await fetch(item.localUrl)).blob();
      if (item.attributes) {
        attributes[fileNameToMediaSlug(item.name)] = item.attributes;
      }
      if (isBoolean(item.condition)) {
        if (item.condition) {
          const fileMinified = data.projectSetting.minify_Js
            ? minify_sync(await blob.text()).code
            : blob;
          return new File([fileMinified], item.name, { type: blob.type });
        } else {
          return new File([" "], item.name, { type: blob.type });
        }
      }
      return new File([blob], item.name, { type: blob.type });
    }),
  );

  const wpScriptDefinitions = buildWpScripts({
    projectSetting: data.projectSetting,
  });
  const externalScriptConfigs = getExternalWpScriptConfigs({
    projectSetting: data.projectSetting,
  });
  const externalSlugs = new Set(
    externalScriptConfigs.map((script) => script.slug),
  );

  const mainScripts = await Promise.all(
    wpScriptDefinitions
      .filter((item) => !item.external)
      .map(async (item) => {
        const blob = await (await fetch(item.localUrl)).blob();
        console.log('buildWpScripts : ' ,item , await (  blob.text()));
        if (item.attributes) {
          attributes[fileNameToMediaSlug(item.name)] = item.attributes;
        }
        if (isBoolean(item.condition)) {
          if (item.condition) {
            const fileMinified = data.projectSetting.minify_Js
              ? minify_sync(await blob.text()).code
              : blob;
            return new File([fileMinified], item.name, { type: blob.type });
          } else {
            return new File([" "], item.name, { type: blob.type });
          }
        }
        return new File([blob], item.name, { type: blob.type });
      }),
  );

  const mainStyles = await Promise.all(
    buildWpStyles({
      projectSetting: data.projectSetting,
    }).map(async (item) => {
      const blob = await (await fetch(item.localUrl)).blob();
      if (item.attributes) {
        attributes[fileNameToMediaSlug(item.name)] = item.attributes;
      }
      if (isBoolean(item.condition)) {
        if (item.condition) {
          const fileMinified = data.projectSetting.minify_Css
            ? await (
                await minify(await blob.text())
              ).css
            : blob;
          return new File([fileMinified], item.name, { type: blob.type });
        } else {
          return new File([" "], item.name, { type: blob.type });
        }
      }
      return new File([blob], item.name, { type: blob.type });
    }),
  );

  let allHeaderJs, allFooterJs, allCss;
  if (data.projectSetting.grap_all_header_scripts_in_single_file) {
    const files = await wp_get_media_files_by_slugs({
      slugs: projecdData.jsHeaderLibs
        .filter((item) => !isExternalManagedScript(item))
        .map((item) => item.slug)
        .filter((slug) => !externalSlugs.has(slug)),
      projectId: id,
    });

    if (isPlainObject(files)) {
      const fileString = Object.values(files)
        .map((file) => file.content || "")
        .join("\n");
      const fileMinified = data.projectSetting.minify_Js
        ? minify_sync(fileString).code
        : fileString;

      allHeaderJs = new File([fileMinified], "inf-all-header-scripts.js", {
        type: "text/javascript",
      });
      allFiles.push(allHeaderJs);
    }
  }

  if (data.projectSetting.grap_all_footer_scripts_in_single_file) {
    const files = await wp_get_media_files_by_slugs({
      slugs: projecdData.jsFooterLibs
        .filter((item) => !isExternalManagedScript(item))
        .map((item) => item.slug)
        .filter((slug) => !externalSlugs.has(slug)),
      projectId: id,
    });

    if (isPlainObject(files)) {
      const fileString = Object.values(files)
        .map((file) => file.content || "")
        .join("\n");
      const fileMinified = data.projectSetting.minify_Js
        ? minify_sync(fileString).code
        : fileString;

      allFooterJs = new File([fileMinified], "inf-all-footer-scripts.js", {
        type: "text/javascript",
      });
      allFiles.push(allFooterJs);
    }
  }

  if (data.projectSetting.grap_all_css_libs_in_single_file) {
    const files = await wp_get_media_files_by_slugs({
      slugs: projecdData.cssLibs.map((item) => item.slug),
      projectId: id,
    });

    if (isPlainObject(files)) {
      const fileString = Object.values(files)
        .map((file) => file.content || "")
        .join("\n");
      const fileMinified = data.projectSetting.minify_Css
        ? minify(fileString).css
        : fileString;

      allCss = new File([fileMinified], "inf-all-styles.css", {
        type: "text/css",
      });
      allFiles.push(allCss);
    }
  }
  // for (const script of mainScripts) {
  //   // const res = await wp_update_media({ file: script, projectId: id });
  //   files.push(script);
  // }

  allFiles.push(...mainHeaderScripts, ...mainScripts);
  // This stylesheet is uploaded as media under wp-content/uploads/YYYY/MM.
  // Emit absolute (CORS-safe) font URLs; relative ../fonts paths resolve to a
  // different uploads month and to the pre-rename font filename.
  const fontsString = getFonts(data.projectData, "", {
    preferAbsoluteUrls: true,
  });
  const fontsMinified = data.projectSetting.minify_Css
    ? minify(fontsString || " ").css
    : fontsString;
  const fontsCss = new File([fontsMinified], "fonts.css", {
    type: "text/css",
  });

  // const infinitelyStyles = new File(
  //   [
  //     data.projectSetting.include_canvas_styles_in_build_file
  //       ? await (await fetch("/styles/style.css")).blob()
  //       : " ",
  //   ],
  //   "infinitely.css",
  //   { type: "text/css" },
  // );

  // const globalRules = new File(
  //   [
  //     !data.projectSetting.enable_tailwind
  //       ? await (await fetch(`/styles/global-rules.css`)).blob()
  //       : " ",
  //   ],
  //   "global-rules.css",
  //   { type: "text/css" },
  // );

  allFiles.push(...[fontsCss, ...mainStyles]); //, infinitelyStyles, globalRules]);

  const uploadRes = await wp_upload_multiple_files({
    projectId: data.id,
    files: allFiles,
  });

  if (!uploadRes.success) {
    throw new Error(
      `Failed to upload media files: ${JSON.stringify(uploadRes)}`,
    );
  }

  /**
   * @type {{[slug: string]: import('@/helpers/types').InfinitelyWpMedia}}
   */
  const files = uploadRes.files;

  /**
   * @type {import('@/helpers/types').WpProject}
   */
  const newUpdatedConfig = {
    mainEditorScripts: {
      footer: [],
      header: [...externalScriptConfigs],
    },
    mainEditorStyles: [],
    all: {
      js: {
        header: {},
        footer: {},
      },
      css: {},
    },
  };

  // Map main scripts to footer
  for (const script of mainScripts) {
    const slug = fileNameToMediaSlug(script.name);

    if (files[slug]) {
      newUpdatedConfig.mainEditorScripts.footer.push({
        ...files[slug],
        attributes: attributes[slug],
      });
    }
    console.log(
      "file slug after update : ",
      slug,
      script,
      files[slug],
      `---------------`,
      attributes,
      attributes[slug],
    );
  }

  // Map main header scripts to header
  for (const script of mainHeaderScripts) {
    const slug = fileNameToMediaSlug(script.name);
    if (files[slug]) {
      newUpdatedConfig.mainEditorScripts.header.push({
        ...files[slug],
        attributes: attributes[slug],
      });
    }
  }

  // Map main styles to mainEditorStyles
  for (const style of mainStyles) {
    const slug = fileNameToMediaSlug(style.name);
    if (files[slug]) {
      newUpdatedConfig.mainEditorStyles.push({
        ...files[slug],
        attributes: attributes[slug],
      });
    }
  }

  if (allHeaderJs) {
    const slug = fileNameToMediaSlug(allHeaderJs.name);
    if (files[slug]) {
      newUpdatedConfig.all.js.header = {
        ...files[slug],
        attributes: attributes[slug],
      };
    }
  }

  if (allFooterJs) {
    const slug = fileNameToMediaSlug(allFooterJs.name);
    if (files[slug]) {
      newUpdatedConfig.all.js.footer = {
        ...files[slug],
        attributes: attributes[slug],
      };
    }
  }

  if (allCss) {
    const slug = fileNameToMediaSlug(allCss.name);
    if (files[slug]) {
      newUpdatedConfig.all.css = {
        ...files[slug],
        attributes: attributes[slug],
      };
    }
  }

  if (data.update_project_config) {
    await db.projects.update(data.id, {
      ...newUpdatedConfig,
      projectSetting: data.projectSetting,
    });

    const newProjectData = await db.projects.get(data.id);
    newProjectData.currentEditingPage = {};
    newProjectData.current_inf_meta = {};
    await wp_update_option({
      optionName: "inf_config",
      projectId: data.id,
      value: newProjectData,
    });
  }

  return {
    success: true,
    files,
    config: newUpdatedConfig,
  };
}

/**
 * Fetch all posts of a given post type via the custom
 * `infinitely-api/v1/get-posts` endpoint (distinct from the standard
 * `wp/v2` collection endpoints used by {@link wp_get}).
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {string} options.post_type
 * @param {number} options.post_id
 * @returns {import("@/helpers/types").WpGetPostsResponse} Parsed JSON array of posts.
 * @throws {Error} If `projectId` is missing or the request fails.
 */
export async function wp_get_posts({ projectId, post_type, post_id }) {
  if (!projectId) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/get-posts?post_type=${post_type}${post_id ? `&post_id=${post_id}` : ""}`,
    ),
    {
      method: "GET",

      headers: {
        Authorization: createWpToken(wp_meta),
        // ❌ DO NOT set Content-Type manually
      },
      // body: formData,
    },
  );

  const json = await response?.json?.();
  console.log("get-posts:", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}

/**
 * Insert a single WordPress post (with optional meta and featured image), via
 * the custom `infinitely-api/v1/insert-post` endpoint.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {object} [options.post_data={}] - WP post fields (title, content, status, type, etc.).
 * @param {object} [options.meta_data={}] - Post meta to attach.
 * @param {File|null} [options.featured_image=null] - Featured image file to upload alongside the post.
 * @returns {Promise<object>} Parsed JSON of the created post.
 * @throws {Error} If `projectId` is missing or the request fails.
 */
export async function wp_insert_post({
  projectId,
  post_data = {},
  meta_data = {},
  featured_image = null, // 👈 pass File object here
}) {
  if (!projectId) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const formData = new FormData();

  // Important: stringify objects
  formData.append("post", JSON.stringify(post_data));
  formData.append("meta", JSON.stringify(meta_data));

  // Append file if exists
  if (featured_image instanceof File) {
    formData.append("featured_image", featured_image);
  }

  for (const [key, value] of formData.entries()) {
    console.log(key, value);
  }
  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/insert-post`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        // ❌ DO NOT set Content-Type manually
      },
      body: formData,
    },
  );

  const json = await response?.json?.();
  console.log("insert-post:", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}

/**
 * @typedef {Object} WpInsertPostData
 * @property {number} [ID]
 * @property {string} [post_title]
 * @property {string} [post_content]
 * @property {string} [post_excerpt]
 * @property {string} [post_status]
 * @property {string} [post_type]
 * @property {string} [post_name]
 * @property {number} [post_author]
 * @property {number} [post_parent]
 * @property {number} [menu_order]
 */

/**
 * @typedef {Object} WpInsertPost
 * @property {WpInsertPostData} post
 * @property {Object.<string, any>} [meta]
 */

/**
 * Insert multiple WordPress posts in a single request, via the custom
 * `infinitely-api/v1/insert-posts` endpoint.
 *
 * @param {Object} options
 * @param {number|string} options.projectId
 * @param {WpInsertPost[]} options.posts
 * @param {import("@/helpers/types").Wp_Meta} options.wp_meta_init
 * @returns {Promise<any>}
 * @throws {Error} If `projectId` is missing, `posts` is empty/not an array, or the request fails.
 */
export async function wp_insert_posts({ projectId, posts, wp_meta_init }) {
  if (!projectId && !isPlainObject(wp_meta_init)) {
    throw new Error("project id not found");
  }

  if (!Array.isArray(posts) || posts.length === 0) {
    throw new Error("Posts array is required");
  }

  const projectData = projectId ? await db.projects.get(+projectId) : null;
  const wp_meta = projectData?.wp_meta || wp_meta_init;

  const formData = new FormData();

  formData.append("posts", JSON.stringify(posts));

  const response = await fetch(
    createWebsiteLink(wp_meta, "infinitely-api/v1/insert-posts"),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
      },
      body: formData,
    },
  );

  if (!response.ok) {
    console.error(response.statusText || `Request failed: ${response.status}`);

    throw new Error(
      response.statusText || `Request failed: ${response.status}`,
    );
  }

  const json = await response.json();
  console.log("Posts insetred : ", json);
  return json;
}

/**
 * Delete multiple WordPress posts in a single request, via the custom
 * `infinitely-api/v1/delete-posts` endpoint.
 *
 * @param {Object} options
 * @param {number|string} options.projectId
 * @param {number[]} options.ids
 * @param {boolean} [options.force=true] - If true, bypasses trash and permanently deletes.
 * @returns {Promise<any>}
 * @throws {Error} If `projectId` is missing, `ids` is empty/not an array, or the request fails.
 */
export async function wp_delete_posts({ projectId, ids, force = true }) {
  if (!projectId) {
    throw new Error("Option name or project id not found");
  }

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error("Ids array is required");
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const formData = new FormData();

  formData.append("ids", JSON.stringify(ids));
  formData.append("force", String(force));

  const response = await fetch(
    createWebsiteLink(wp_meta, "infinitely-api/v1/delete-posts"),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
      },
      body: formData,
    },
  );

  const json = await response.json();

  if (!response.ok) {
    throw new Error(json?.message || `Request failed: ${response.status}`);
  }

  return json;
}

/**
 * Save a post's editor code (per-post meta + optional global assets) in one
 * call, via the custom `infinitely-api/v1/save-code` endpoint.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {number|string} options.post_id
 * @param {object} [options.meta={}] - Per-post Infinitely meta to save.
 * @param {object} [options.global={}] - Global (site-wide) code/assets to save alongside.
 * @param {string|boolean} options.save_state
 * @returns {Promise<object>} Parsed JSON save result.
 * @throws {Error} If `projectId`, `post_id`, or `save_state` is missing/falsy.
 */
export async function wp_save_code({
  projectId,
  post_id,
  meta = {},
  global = {},
  save_state,
}) {
  if (!(projectId && post_id && save_state)) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/save-code`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        post_id,
        meta,
        global,
        save_state,
      }),
    },
  );

  const json = await response.json();
  console.log("save-code : ", json);
  return json;
}

/**
 * Fetch all Infinitely "symbols" (reusable components) registered on the
 * site, via the custom `infinitely-api/v1/get-symbols` endpoint.
 *
 * Note: unlike most other `wp_*` calls here, this request does not send an
 * `Authorization` header.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @returns {Promise<any>} Parsed JSON array/collection of symbols.
 * @throws {Error} If `projectId` is missing or the request fails.
 */
export async function wp_get_symbols({ projectId }) {
  if (!projectId) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/get-symbols`),
    {
      method: "GET",
    },
  );

  const json = await response?.json?.();
  console.log("get symbols:", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}

/**
 * Update a single symbol's post meta, via `infinitely-api/v1/update-symbol`.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {number|string} options.symbol_id
 * @param {object} options.symbol_meta - New meta payload to store for the symbol (sent as `post_meta`).
 * @returns {Promise<any>} Parsed JSON update result.
 * @throws {Error} If `projectId`, `symbol_id`, or a plain-object `symbol_meta` is missing, or the request fails.
 */
export async function wp_update_symbol({ projectId, symbol_id, symbol_meta }) {
  if (!(projectId && symbol_id && isPlainObject(symbol_meta))) {
    throw new Error(`Symbol id name or project id or symbol meta not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/update-symbol`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        symbol_id,
        post_meta: symbol_meta,
      }),
    },
  );

  const json = await response?.json?.();
  console.log("update symbols", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}

/**
 * Batch-update several symbols at once, via `infinitely-api/v1/update-symbols`.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @param {object[]} [options.symbols=[]] - Array of symbol update payloads (shape defined by the WP-side handler).
 * @returns {Promise<any>} Parsed JSON update result.
 * @throws {Error} If `projectId`/`symbols` (as array) is missing, or the request fails.
 */
export async function wp_update_symbols({ projectId, symbols = [] }) {
  if (!(projectId && isArray(symbols))) {
    throw new Error(`Symbols or project id or not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/update-symbols`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        symbols,
      }),
    },
  );

  const json = await response?.json?.();
  console.log("update symbols", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}

/**
 * Fetch all registered GrapesJS blocks for the site, via the custom
 * `infinitely-api/v1/get-blocks` endpoint.
 *
 * Note: like {@link wp_get_symbols}, this request does not send an
 * `Authorization` header.
 *
 * @param {object} options
 * @param {number} options.projectId
 * @returns {Promise<any>} Parsed JSON array/collection of blocks.
 * @throws {Error} If `projectId` is missing or the request fails.
 */
export async function wp_get_blocks({ projectId }) {
  if (!projectId) {
    throw new Error(`Option name or project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/get-blocks`),
    {
      method: "GET",
    },
  );

  const json = await response?.json?.();
  console.log("get symbols:", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}

/**
 *
 * @param {{
 * projectId : number,
 * symbol_ids : string[]
 * }} param0
 * @returns
 */
export async function wp_unlink_symbols({ projectId, symbol_ids = [] }) {
  if (!projectId) {
    throw new Error(`project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/symbols/remove-references`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        symbol_ids,
      }),
    },
  );

  const json = await response?.json?.();
  console.log("unlink symbols:", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}

/**
 *
 * @param {{
 * projectId : number,
 * post_id : number
 * }} param0
 * @returns {{
 * helmet : import("@/helpers/types").WpHelemet
 * post_id : number
 * success : boolean
 * }}
 */
export async function wp_get_post_helmet({ projectId, post_id }) {
  if (!projectId) {
    throw new Error(`project id not founded`);
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/helmet/get?post_id=${post_id}`,
    ),
    {
      method: "GET",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  const json = await response?.json?.();
  console.log("helmet/get:", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}

/**
 *
 * @param {{
 *  projectId : number,
 *  post_id : number,
 *  helmet : import("@/helpers/types").WpHelemet
 *  fileBlob : Blob | File
 * }} param0
 * @returns
 */
export async function wp_update_post_helmet({
  projectId,
  post_id,
  helmet,
  fileBlob,
}) {
  if (!projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const formData = new FormData();
  formData.append("post_id", post_id);
  formData.append("helmet", JSON.stringify(helmet));
  formData.append("logo", fileBlob); // ← the Blob

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/helmet/update`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
      },
      body: formData,
    },
  );

  const json = await response?.json?.();
  console.log("helmet/update:", json);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return json;
}
export async function wp_get_all_files({ projectId }) {
  if (!projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/media/get-all-files`),
    {
      headers: { Authorization: createWpToken(wp_meta) },
    },
  );

  const formDataRes = await response?.formData?.();
  console.log("helmet/update:", formDataRes);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return formDataRes;
}

/**
 *
 * @param {{
 *  projectId : number
 * }} param0
 * @returns {import("@/helpers/types").SettingsGetResponse}
 */
export async function wp_get_settings({ projectId }) {
  if (!projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/settings`),
    {
      headers: { Authorization: createWpToken(wp_meta) },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 *
 * @param {{
 *  projectId : number,
 *  settings : import("@/helpers/types").WpSettings
 * }} param0
 * @returns {import("@/helpers/types").SettingsUpdateResponse}
 */
export async function wp_update_settings({ projectId, settings }) {
  if (!projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(wp_meta, `infinitely-api/v1/settings/update`),
    {
      method: "POST",
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        settings,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 * Fetch token schema with optional scope variables
 * @param {{
 *  projectId: number,
 *  post_id: number,
 *  vars?: Array<{name: string, query?: object, source?: string, data?: any}>,
 *  include_arrays?: boolean
 * }} param0
 * @returns {Promise<{success: boolean, post_id: number, groups: object}>}
 */
export async function wp_get_tokens({
  projectId,
  post_id,
  vars = [],
  include_arrays = true,
}) {
  if (!projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  // Build query params
  const params = new URLSearchParams();
  if (post_id) params.append("post_id", post_id);
  if (include_arrays) params.append("include_arrays", "1");
  if (vars.length > 0) params.append("vars", JSON.stringify(vars));

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/get-tokens?${params.toString()}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 *
 * @param {import("@/helpers/types").WpPostTypesParams} param0
 * @returns {import("@/helpers/types").WpPostTypesResponse}
 */
export async function wp_get_post_types({
  projectId,
  exclude = [],
  show_builtin = false,
}) {
  if (!projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  // 🔥 FIX 1: Safely convert to a comma-separated string (handles both arrays and strings)
  const excludeString = Array.isArray(exclude) ? exclude.join(",") : exclude;

  // 🔥 FIX 2: Use encodeURIComponent instead of JSON.stringify
  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/all-post-types?exclude=${encodeURIComponent(excludeString)}&show_builtin=${show_builtin}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}
/**
 *
 * @param {import("@/helpers/types").WpAuthorsParams & {projectId : number}} params
 * @returns {import("@/helpers/types").WpAuthorsResponse}
 */
export async function wp_get_authors(params) {
  if (!params.projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/authors?${new URLSearchParams(params).toString()}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 *
 * @param {import("@/helpers/types").WpPostsAllParams & {projectId: number}} params
 * @returns {import("@/helpers/types").WpPostsAllResponse}
 */
export async function wp_get_all_posts(params) {
  if (!params.projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+params.projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/posts-all?${new URLSearchParams(params).toString()}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 *
 * @param {import("@/helpers/types").WpCategoriesAllParams & {projectId : number}} params
 * @returns {import("@/helpers/types").WpCategoriesAllResponse}
 */
export async function wp_get_all_categoires(params) {
  if (!params.projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+params.projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/categories-all?${new URLSearchParams(params).toString()}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 *
 * @param {import("@/helpers/types").WpTagsAllParams & {projectId : number}} params
 * @returns {import("@/helpers/types").WpTagsAllResponse}
 */
export async function wp_get_all_tags(params) {
  if (!params.projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+params.projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/tags-all?${new URLSearchParams(params).toString()}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 *
 * @param {import("@/helpers/types").WpTaxonomiesAllParams & {projectId : number}} params
 * @returns {import("@/helpers/types").WpTaxonomiesAllResponse}
 */
export async function wp_get_all_taxonomies(params) {
  if (!params.projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+params.projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/taxonomies-all?${new URLSearchParams(params).toString()}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 *
 * @param {import("@/helpers/types").WpTermsAllParams} params
 * @returns {import("@/helpers/types").WpTermsAllResponse}
 */
export async function wp_get_all_terms(params) {
  if (!params.projectId) {
    throw new Error(`project id not founded`);
  }
  const projectData = await db.projects.get(+params.projectId);
  const wp_meta = projectData.wp_meta;

  const response = await fetch(
    createWebsiteLink(
      wp_meta,
      `infinitely-api/v1/terms-all?${new URLSearchParams(params).toString()}`,
    ),
    {
      headers: {
        Authorization: createWpToken(wp_meta),
        "Content-Type": "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

/**
 * Generic request helper for the WordPress code snippets REST endpoints.
 *
 * Worker-safe: it only uses IndexedDB, URL building and `fetch` (never
 * `window`/`document`), so it can be registered in `wpCommands` and called
 * through the worker bridge like the other WordPress commands.
 *
 * @param {object} options
 * @param {number|string} options.projectId - Local project id holding the WP connection meta.
 * @param {string} options.endpoint - Path under `infinitely-api/v1/` (e.g. `snippets/nonce`, `snippets/12/execute`).
 * @param {string} [options.method="GET"] - HTTP method.
 * @param {object} [options.params={}] - Query params appended for GET/HEAD requests.
 * @param {*} [options.body] - JSON body sent for every non-GET/HEAD request.
 * @param {string} [options.nonce] - Optional WP REST nonce, sent as `X-WP-Nonce`.
 * @returns {Promise<any>} Parsed JSON response.
 * @throws {Error} If the ids are missing, the response is not ok, or WP reports an error.
 */
export async function wp_snippets_request({
  projectId,
  endpoint,
  method = "GET",
  params = {},
  body,
  nonce,
}) {
  if (!(projectId && endpoint)) {
    throw new Error(
      `Project id or endpoint not founded in : wp_snippets_request`,
    );
  }

  const projectData = await db.projects.get(+projectId);
  const wp_meta = projectData?.wp_meta;
  const upperMethod = String(method || "GET").toUpperCase();
  const strParams = toQueryParams(params);
  const query = strParams ? `?${strParams}` : "";
  const url = `${createWebsiteLink(
    wp_meta,
    `infinitely-api/v1/${endpoint}`,
  )}${query}`;
  const headers = {
    Accept: "application/json",
    Authorization: createWpToken(wp_meta),
  };

  if (nonce) headers["X-WP-Nonce"] = String(nonce);

  const init = { method: upperMethod, headers };
  if (upperMethod !== "GET" && upperMethod !== "HEAD") {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body === undefined ? {} : body);
  }

  const response = await fetch(url, init);
  let json = null;

  try {
    json = await response.json();
  } catch {
    json = null;
  }

  const throwSnippetError = () => {
    const message =
      json?.error?.message ||
      json?.message ||
      json?.data?.message ||
      (typeof json?.error === "string" ? json.error : "") ||
      json?.error?.code ||
      json?.code;
    const detail = message ? `: ${message}` : "";
    const status = response.status || upperMethod;

    const error = new Error(
      `Snippets request failed (${status} ${
        response.statusText || upperMethod
      })${detail}`,
    );

    // Keep the structured WP payload (code/message/validation/hook) so the
    // builder can show validation errors returned with a 400 response.
    error.payload = json;
    error.code = json?.error?.code || json?.code;
    error.validation = json?.validation;
    error.hook = json?.hook;
    error.status = status;
    throw error;
  };

  if (!response.ok) throwSnippetError();

  if (json === null) {
    throw new Error(
      `Snippets request failed: invalid JSON response (${response.status})`,
    );
  }

  // Guard against a 200 response carrying `{ success: false, error, ... }`.
  if (json.success === false) throwSnippetError();

  return json;
}
