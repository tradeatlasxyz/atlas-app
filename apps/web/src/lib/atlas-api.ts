import axios, { type AxiosError, type AxiosResponse } from "axios";
import { ATLAS_API_BASE } from "./config";

export type AtlasApiError = {
  message: string;
  status?: number;
  details?: unknown;
};

export const atlasApi = axios.create({
  baseURL: ATLAS_API_BASE,
});

const normalizeError = (error: unknown): AtlasApiError => {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<any>;
    return {
      message: axiosError.response?.data?.detail || axiosError.message,
      status: axiosError.response?.status,
      details: axiosError.response?.data,
    };
  }

  if (error instanceof Error) {
    return { message: error.message };
  }

  return { message: "Unknown API error" };
};

export const requestAtlas = async <T>(
  request: Promise<AxiosResponse<T>>
): Promise<T> => {
  try {
    const response = await request;
    return response.data;
  } catch (error) {
    throw normalizeError(error);
  }
};

export const isAtlasApiError = (error: unknown): error is AtlasApiError =>
  typeof error === "object" && error !== null && "message" in error;
