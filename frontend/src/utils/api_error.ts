import { AxiosResponse } from 'axios';

// Custom error class for API errors
export class ApiError extends Error {
  constructor(
    public status: number,
    public message: string,
    public data?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiCall<T = any>(axiosCall: Promise<AxiosResponse<T>>): Promise<T> {
    try {
      const response = await axiosCall;
      return response.data;
    } catch (error: any) {
      if (error.response) {
        const { status, data } = error.response;
        throw new ApiError(
          status, 
          data?.message || data?.error || 'An error occurred', 
          data
        );
      } else if (error.request) {
        throw new Error('Network error: Could not connect to server');
      } else {
        throw new Error(`Request error: ${error.message}`);
      }
    }
  }