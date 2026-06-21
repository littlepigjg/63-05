import { JsonRepository } from './JsonRepository.js';
import type { ConfigData, Project, ConfigItem, CopyStrategy, CopyConfigResult } from '../../shared/types.js';

export class ConfigRepository {
  private repo: JsonRepository<ConfigData>;

  constructor() {
    this.repo = new JsonRepository<ConfigData>('config.json', {
      encryptionKey: '',
      projects: [],
    });
  }

  async getData(): Promise<ConfigData> {
    return this.repo.read();
  }

  async saveData(data: ConfigData): Promise<void> {
    await this.repo.write(data);
  }

  async getAllProjects(): Promise<Project[]> {
    const data = await this.getData();
    return data.projects;
  }

  async getProjectById(id: string): Promise<Project | undefined> {
    const data = await this.getData();
    return data.projects.find((p) => p.id === id);
  }

  async createProject(project: Project): Promise<Project> {
    const data = await this.getData();
    data.projects.push(project);
    await this.saveData(data);
    return project;
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project | null> {
    const data = await this.getData();
    const idx = data.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    data.projects[idx] = { ...data.projects[idx], ...updates, updatedAt: new Date().toISOString() };
    await this.saveData(data);
    return data.projects[idx];
  }

  async deleteProject(id: string): Promise<boolean> {
    const data = await this.getData();
    const idx = data.projects.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    data.projects.splice(idx, 1);
    await this.saveData(data);
    return true;
  }

  async getEnvironmentConfigs(projectId: string, envName: string): Promise<ConfigItem[] | null> {
    const project = await this.getProjectById(projectId);
    if (!project) return null;
    const env = project.environments.find((e) => e.name === envName);
    return env ? env.configs : null;
  }

  async addConfigItem(projectId: string, envName: string, item: ConfigItem): Promise<ConfigItem | null> {
    const data = await this.getData();
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return null;
    let env = project.environments.find((e) => e.name === envName);
    if (!env) {
      env = { name: envName, configs: [] };
      project.environments.push(env);
    }
    const existing = env.configs.find((c) => c.key === item.key);
    if (existing) return null;
    env.configs.push(item);
    project.updatedAt = new Date().toISOString();
    await this.saveData(data);
    return item;
  }

  async updateConfigItem(projectId: string, envName: string, key: string, updates: Partial<ConfigItem>): Promise<ConfigItem | null> {
    const data = await this.getData();
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return null;
    const env = project.environments.find((e) => e.name === envName);
    if (!env) return null;
    const config = env.configs.find((c) => c.key === key);
    if (!config) return null;
    Object.assign(config, updates, { updatedAt: new Date().toISOString() });
    project.updatedAt = new Date().toISOString();
    await this.saveData(data);
    return config;
  }

  async deleteConfigItem(projectId: string, envName: string, key: string): Promise<boolean> {
    const data = await this.getData();
    const project = data.projects.find((p) => p.id === projectId);
    if (!project) return false;
    const env = project.environments.find((e) => e.name === envName);
    if (!env) return false;
    const idx = env.configs.findIndex((c) => c.key === key);
    if (idx === -1) return false;
    env.configs.splice(idx, 1);
    project.updatedAt = new Date().toISOString();
    await this.saveData(data);
    return true;
  }

  async getEncryptionKey(): Promise<string> {
    const data = await this.getData();
    return data.encryptionKey;
  }

  async setEncryptionKey(key: string): Promise<void> {
    const data = await this.getData();
    data.encryptionKey = key;
    await this.saveData(data);
  }

  async copyConfigItem(
    sourceProjectId: string,
    sourceEnvName: string,
    key: string,
    targetProjectId: string,
    targetEnvName: string,
    strategy?: CopyStrategy,
    newKey?: string,
  ): Promise<CopyConfigResult> {
    const data = await this.getData();

    const sourceProject = data.projects.find((p) => p.id === sourceProjectId);
    const sourceEnv = sourceProject?.environments.find((e) => e.name === sourceEnvName);
    const sourceItem = sourceEnv?.configs.find((c) => c.key === key);
    if (!sourceProject || !sourceEnv || !sourceItem) {
      return { status: 'source_not_found' };
    }

    const targetProject = data.projects.find((p) => p.id === targetProjectId);
    if (!targetProject) {
      return { status: 'target_project_not_found' };
    }

    let targetEnv = targetProject.environments.find((e) => e.name === targetEnvName);
    if (!targetEnv) {
      targetEnv = { name: targetEnvName, configs: [] };
      targetProject.environments.push(targetEnv);
    }

    const keyExists = targetEnv.configs.some((c) => c.key === key);

    if (keyExists && !strategy) {
      return { status: 'conflict', existingKey: key };
    }

    const buildItem = (itemKey: string): ConfigItem => ({
      key: itemKey,
      value: sourceItem.value,
      description: sourceItem.description,
      encrypted: sourceItem.encrypted,
      iv: sourceItem.iv,
      tag: sourceItem.tag,
      updatedAt: new Date().toISOString(),
      updatedBy: 'admin',
    });

    if (!keyExists) {
      const item = buildItem(key);
      targetEnv.configs.push(item);
      targetProject.updatedAt = new Date().toISOString();
      await this.saveData(data);
      return { status: 'success', action: 'copied', item };
    }

    switch (strategy) {
      case 'skip': {
        const existing = targetEnv.configs.find((c) => c.key === key)!;
        return { status: 'success', action: 'skipped', item: existing };
      }
      case 'overwrite': {
        const idx = targetEnv.configs.findIndex((c) => c.key === key);
        const item = buildItem(key);
        targetEnv.configs[idx] = item;
        targetProject.updatedAt = new Date().toISOString();
        await this.saveData(data);
        return { status: 'success', action: 'overwritten', item };
      }
      case 'rename': {
        if (!newKey) {
          return { status: 'need_newkey' };
        }
        if (targetEnv.configs.some((c) => c.key === newKey)) {
          return { status: 'rename_key_exists', existingKey: newKey };
        }
        const item = buildItem(newKey);
        targetEnv.configs.push(item);
        targetProject.updatedAt = new Date().toISOString();
        await this.saveData(data);
        return { status: 'success', action: 'renamed', item };
      }
    }

    return { status: 'conflict', existingKey: key };
  }
}

export const configRepository = new ConfigRepository();
