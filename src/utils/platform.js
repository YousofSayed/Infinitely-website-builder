import { electronApi } from "@/utils/electronApi";

export const isDesktop =
  typeof window !== "undefined" &&
  electronApi?.isDesktop === true;