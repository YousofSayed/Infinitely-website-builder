import { fetcherWorker } from "@/helpers/defineWorkers";
import {
  callWorkerCommand,
  getProjectId,
  isWordpress,
} from "@/helpers/functions";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

/**
 * All snippet REST traffic goes through the fetcher worker so this UI uses the
 * same WordPress connection, auth headers and error handling as the other
 * builders.
 */
function requestSnippets({
  endpoint,
  method = "GET",
  params,
  body,
  nonce,
  projectId,
} = {}) {
  return callWorkerCommand(fetcherWorker, "wp_snippets_request", {
    projectId: projectId || getProjectId(),
    endpoint,
    method,
    params,
    body,
    nonce,
  });
}

/** Stable query keys — the list key is also invalidated by every mutation. */
export const wpSnippetsQueryKeys = {
  nonce: () => ["wp_snippets_nonce", getProjectId()],
  catalog: () => ["wp_snippets_catalog", getProjectId()],
  list: () => ["wp_snippets", getProjectId()],
};

const SNIPPET_FIELDS = [
  "name",
  "description",
  "code",
  "hook",
  "is_filter",
  "priority",
  "accepted_args",
  "enabled",
];

function pickSnippetPayload(variables = {}) {
  return SNIPPET_FIELDS.reduce((payload, key) => {
    if (variables[key] !== undefined) payload[key] = variables[key];
    return payload;
  }, {});
}

function endpointForId(id) {
  return `snippets/${encodeURIComponent(id)}`;
}

export const useSnippetNonce = () =>
  useQuery({
    queryKey: wpSnippetsQueryKeys.nonce(),
    queryFn: () => requestSnippets({ endpoint: "snippets/nonce" }),
    enabled: isWordpress(),
    refetchOnMount: false,
    select: (response) => response?.nonce || response?.data?.nonce || "",
  });

export const useSnippetsCatalog = (nonce = "") =>
  useQuery({
    queryKey: wpSnippetsQueryKeys.catalog(),
    queryFn: () => requestSnippets({ endpoint: "snippets/catalog", nonce }),
    enabled: Boolean(nonce) && isWordpress(),
    refetchOnMount: false,
    select: (response) => response?.catalog || response || {},
  });

export const useSnippets = (nonce = "") =>
  useQuery({
    queryKey: wpSnippetsQueryKeys.list(),
    queryFn: () => requestSnippets({ endpoint: "snippets", nonce }),
    enabled: Boolean(nonce) && isWordpress(),
    refetchOnMount: false,
    select: (response) =>
      Array.isArray(response?.snippets)
        ? response.snippets
        : Array.isArray(response)
          ? response
          : [],
  });

function useSnippetsMutation(config) {
  const queryClient = useQueryClient();

  return useMutation({
    ...config,
    onSuccess: (...args) => {
      queryClient.invalidateQueries({
        queryKey: wpSnippetsQueryKeys.list(),
        refetchType: "all",
      });
      config.onSuccess?.(...args);
    },
  });
}

/** `variables`: { nonce, code, hook, is_filter, accepted_args } */
export const useValidateSnippet = () =>
  useSnippetsMutation({
    mutationFn: (variables = {}) =>
      requestSnippets({
        endpoint: "snippets/validate",
        method: "POST",
        nonce: variables.nonce,
        projectId: variables.projectId,
        body: {
          code: variables.code || "",
          hook: variables.hook || "",
          is_filter: Boolean(variables.is_filter),
          accepted_args: Number(variables.accepted_args) || 0,
        },
      }),
  });

/** `variables`: { nonce, name, description, code, hook, is_filter, priority, accepted_args, enabled } */
export const useCreateSnippet = () =>
  useSnippetsMutation({
    mutationFn: (variables = {}) =>
      requestSnippets({
        endpoint: "snippets",
        method: "POST",
        nonce: variables.nonce,
        projectId: variables.projectId,
        body: pickSnippetPayload(variables),
      }),
  });

/** `variables`: { nonce, id, ...snippet fields } */
export const useUpdateSnippet = () =>
  useSnippetsMutation({
    mutationFn: (variables = {}) =>
      requestSnippets({
        endpoint: endpointForId(variables.id),
        method: "PUT",
        nonce: variables.nonce,
        projectId: variables.projectId,
        body: pickSnippetPayload(variables),
      }),
  });

/** `variables`: { nonce, id } */
export const useDeleteSnippet = () =>
  useSnippetsMutation({
    mutationFn: (variables = {}) =>
      requestSnippets({
        endpoint: endpointForId(variables.id),
        method: "DELETE",
        nonce: variables.nonce,
        projectId: variables.projectId,
        body: {},
      }),
  });

/** `variables`: { nonce, id, body? } */
export const useExecuteSnippet = () =>
  useSnippetsMutation({
    mutationFn: (variables = {}) =>
      requestSnippets({
        endpoint: `${endpointForId(variables.id)}/execute`,
        method: "POST",
        nonce: variables.nonce,
        projectId: variables.projectId,
        body: variables.body || {},
      }),
  });
