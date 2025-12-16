import axios from 'axios';
import { apiCall } from '../utils/api_error';
import {
  Servant,
  Trait,
  APIResponse,
  PaginatedData,
  AppendSkill,
  ServantFilterRequest,
  ServantWithBondFilter
} from '@shared/types';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export class ServantAPI {
  // Get servants according to filters and pagination
  static async getServants(filters: ServantFilterRequest): Promise<APIResponse<PaginatedData<Servant[]>>> {
    return apiCall(api.post('/servants', filters));
  }

  // Get servants with bond filters
  static async getServantsBondFilter(filters: ServantFilterRequest): Promise<APIResponse<PaginatedData<ServantWithBondFilter[]>>> {
    return apiCall(api.post('/servants/bond-filter', filters));
  }

  // Get servant by ID
  static async getServantById(id: number): Promise<APIResponse<Servant>> {
    return apiCall(api.get(`/servants/${id}`));
  }

  // Create new servant
  static async createServant(servant: Partial<Servant>): Promise<APIResponse<Servant>> {
    return apiCall(api.post('/servants/create', servant));
  }

  // Update servant
  static async updateServant(servant_id: number, servant: Partial<Servant>): Promise<APIResponse<Servant>> {
    return apiCall(api.patch(`/servants/${servant_id}`, servant));
  }

  // Delete servant
  static async deleteServant(id: number): Promise<void> {
    await apiCall(api.delete(`/servants/${id}`));
  }

  // Get all classes
  static async getClasses(): Promise<string[]> {
    return apiCall(api.get('/servants/classes'));
  }

  // Get all traits
  static async getTraits(): Promise<APIResponse<Trait[]>> {
    return apiCall(api.get('/traits'));
  }

  // Get all traits with joint use count
  static async getTraitsUseCount(junction: string): Promise<APIResponse<Trait[]>> {
    return apiCall(api.get(`/traits/usage/${junction}`));
  }

  // Get all icons
  static async getImages(folderPath: string): Promise<APIResponse<string[]>> {
    return apiCall(api.get(`/media/images?folder=${folderPath}`));
  }

  // Get all append skills
  static async getAppendSkills(): Promise<APIResponse<AppendSkill[]>> {
    return apiCall(api.get('/append_skills'));
  }
}

export class TraitAPI {
  // Get all traits
  static async getTraits(): Promise<APIResponse<Trait[]>> {
    return apiCall(api.get('/traits'));
  }

  // Get trait by ID
  static async getTraitById(id: number): Promise<APIResponse<Trait>> {
    return apiCall(api.get(`/traits/${id}`));
  }

  // Create new trait
  static async createTrait(trait: Partial<Trait>): Promise<APIResponse<Trait>> {
    return apiCall(api.post('/traits', trait));
  }

  // Update trait
  static async updateTrait(id: number, trait: Partial<Trait>): Promise<APIResponse<Trait>> {
    return apiCall(api.patch(`/traits/${id}`, trait));
  }

  // Delete trait
  static async deleteTrait(id: number): Promise<void> {
    await apiCall(api.delete(`/traits/${id}`));
  }
}

export default api;