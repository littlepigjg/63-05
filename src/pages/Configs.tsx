import { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Lock, Download, Upload, FolderPlus, ChevronDown, Copy, AlertTriangle } from 'lucide-react';
import { useAppStore } from '@/stores/appStore';
import { useProjects, useConfigs } from '@/hooks';
import PageHeader from '@/components/PageHeader';
import Badge from '@/components/Badge';
import Modal from '@/components/Modal';
import { maskValue, envLabel } from '@/utils/format';
import type { ConfigItem, CopyStrategy } from '../../shared/types';

const DEFAULT_ENVS = ['development', 'testing', 'production'];

export default function Configs() {
  const { selectedProjectId, setSelectedProjectId, selectedEnv, setSelectedEnv } = useAppStore();
  const { projects, createProject } = useProjects();
  const { configs, addConfig, updateConfig, deleteConfig, copyConfig, loading } = useConfigs({
    projectId: selectedProjectId,
    envName: selectedEnv,
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showEnvModal, setShowEnvModal] = useState(false);
  const [editingConfig, setEditingConfig] = useState<ConfigItem | null>(null);
  const [formKey, setFormKey] = useState('');
  const [formValue, setFormValue] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formEncrypted, setFormEncrypted] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [envName, setEnvName] = useState('');
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [copySource, setCopySource] = useState<ConfigItem | null>(null);
  const [copyTargetProjectId, setCopyTargetProjectId] = useState('');
  const [copyTargetEnv, setCopyTargetEnv] = useState('');
  const [copyStrategy, setCopyStrategy] = useState<CopyStrategy>('skip');
  const [copyNewKey, setCopyNewKey] = useState('');
  const [copyConflict, setCopyConflict] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [copySubmitting, setCopySubmitting] = useState(false);

  const currentProject = projects.find((p) => p.id === selectedProjectId);

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId, setSelectedProjectId]);

  const resetForm = () => {
    setFormKey('');
    setFormValue('');
    setFormDesc('');
    setFormEncrypted(false);
  };

  const handleAddConfig = async () => {
    if (!selectedProjectId || !formKey) return;
    const result = await addConfig(formKey, formValue, formDesc, formEncrypted);
    if (result) {
      setShowAddModal(false);
      resetForm();
    }
  };

  const handleEditConfig = async () => {
    if (!selectedProjectId || !editingConfig) return;
    const body: Partial<ConfigItem> = {};
    if (formValue !== undefined && formValue !== '') body.value = formValue;
    if (formDesc !== undefined) body.description = formDesc;
    body.encrypted = formEncrypted;
    const result = await updateConfig(editingConfig.key, body);
    if (result) {
      setShowEditModal(false);
      setEditingConfig(null);
      resetForm();
    }
  };

  const handleDeleteConfig = async (key: string) => {
    if (!confirm(`确定删除配置项 "${key}" 吗？`)) return;
    await deleteConfig(key);
  };

  const handleCreateProject = async () => {
    if (!projectName) return;
    const project = await createProject(projectName, projectDesc);
    if (project) {
      setShowProjectModal(false);
      setProjectName('');
      setProjectDesc('');
      setSelectedProjectId(project.id);
    }
  };

  const handleAddEnv = async () => {
    if (!selectedProjectId || !envName) return;
    const result = await addConfig('_init', '', 'Environment initializer', false);
    if (result) {
      setShowEnvModal(false);
      setEnvName('');
      setSelectedEnv(envName);
    }
  };

  const handleExport = () => {
    const data = JSON.stringify(configs, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentProject?.name || 'config'}_${selectedEnv}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file || !selectedProjectId) return;
      const text = await file.text();
      try {
        const items = JSON.parse(text);
        if (Array.isArray(items)) {
          for (const item of items) {
            await addConfig(item.key, item.value || '', item.description || '', false);
          }
        }
      } catch {
        alert('导入失败：无效的JSON文件');
      }
    };
    input.click();
  };

  const openEditModal = (config: ConfigItem) => {
    setEditingConfig(config);
    setFormValue(config.encrypted ? '' : config.value);
    setFormDesc(config.description);
    setFormEncrypted(config.encrypted);
    setShowEditModal(true);
  };

  const resetCopyForm = () => {
    setCopySource(null);
    setCopyTargetProjectId('');
    setCopyTargetEnv('');
    setCopyStrategy('skip');
    setCopyNewKey('');
    setCopyConflict(false);
    setCopyError(null);
    setCopySubmitting(false);
  };

  const openCopyModal = (config: ConfigItem) => {
    setCopySource(config);
    setCopyTargetProjectId(selectedProjectId || '');
    setCopyTargetEnv('');
    setCopyStrategy('skip');
    setCopyNewKey('');
    setCopyConflict(false);
    setCopyError(null);
    setCopySubmitting(false);
    setShowCopyModal(true);
  };

  const closeCopyModal = () => {
    setShowCopyModal(false);
    resetCopyForm();
  };

  const onCopyTargetProjectChange = (id: string) => {
    setCopyTargetProjectId(id);
    setCopyTargetEnv('');
    setCopyConflict(false);
    setCopyError(null);
  };

  const onCopyTargetEnvChange = (env: string) => {
    setCopyTargetEnv(env);
    setCopyConflict(false);
    setCopyError(null);
  };

  const copySuccessMessage = (action: 'copied' | 'skipped' | 'overwritten' | 'renamed', itemKey: string) => {
    switch (action) {
      case 'copied':
        return '配置项已成功复制到目标环境';
      case 'skipped':
        return '已跳过（目标环境存在同名配置项）';
      case 'overwritten':
        return '已覆盖目标环境中的同名配置项';
      case 'renamed':
        return `已重命名为 "${itemKey}" 并复制到目标环境`;
    }
  };

  const handleCopyConfig = async () => {
    if (!copySource || !copyTargetProjectId || !copyTargetEnv.trim()) return;
    setCopySubmitting(true);
    setCopyError(null);
    const res = await copyConfig(copySource.key, copyTargetProjectId, copyTargetEnv.trim());
    setCopySubmitting(false);
    if (!res || !res.success || !res.data) {
      setCopyError(res?.error || '复制失败，请重试');
      return;
    }
    const result = res.data;
    if (result.status === 'conflict') {
      setCopyConflict(true);
      return;
    }
    if (result.status === 'success') {
      alert(copySuccessMessage(result.action, result.item.key));
      closeCopyModal();
    }
  };

  const handleCopyConfirm = async () => {
    if (!copySource || !copyTargetProjectId || !copyTargetEnv.trim()) return;
    if (copyStrategy === 'rename' && !copyNewKey.trim()) {
      setCopyError('请输入新的键名');
      return;
    }
    setCopySubmitting(true);
    setCopyError(null);
    const newKey = copyStrategy === 'rename' ? copyNewKey.trim() : undefined;
    const res = await copyConfig(copySource.key, copyTargetProjectId, copyTargetEnv.trim(), copyStrategy, newKey);
    setCopySubmitting(false);
    if (!res || !res.success || !res.data) {
      setCopyError(res?.error || '复制失败，请重试');
      return;
    }
    const result = res.data;
    if (result.status === 'rename_key_exists') {
      setCopyError(`键名 "${result.existingKey}" 已存在，请更换一个`);
      return;
    }
    if (result.status === 'need_newkey') {
      setCopyError('请输入新的键名');
      return;
    }
    if (result.status === 'conflict') {
      setCopyError('目标环境已存在该配置项，请选择处理方式');
      return;
    }
    if (result.status === 'success') {
      alert(copySuccessMessage(result.action, result.item.key));
      closeCopyModal();
    }
  };

  const projectEnvs = currentProject?.environments.map((e) => e.name) || [];
  const allEnvs = [...new Set([...DEFAULT_ENVS, ...projectEnvs])];

  const copyTargetProject = projects.find((p) => p.id === copyTargetProjectId);
  const copyTargetEnvs = copyTargetProject?.environments.map((e) => e.name) || [];
  const copyAllTargetEnvs = [...new Set([...DEFAULT_ENVS, ...copyTargetEnvs])];

  return (
    <div className="animate-slide-in">
      <PageHeader title="配置管理" subtitle="按项目和环境管理配置项" actions={
        <div className="flex items-center gap-2">
          <button onClick={handleExport} className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-[#94A3B8] border border-[#334155] rounded-lg hover:bg-[#334155] transition-colors">
            <Download className="w-4 h-4" /> 导出
          </button>
          <button onClick={handleImport} className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-[#94A3B8] border border-[#334155] rounded-lg hover:bg-[#334155] transition-colors">
            <Upload className="w-4 h-4" /> 导入
          </button>
          <button onClick={() => setShowProjectModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-[#94A3B8] border border-[#334155] rounded-lg hover:bg-[#334155] transition-colors">
            <FolderPlus className="w-4 h-4" /> 新建项目
          </button>
          <button onClick={() => setShowAddModal(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-emerald-500/15 text-emerald-400 rounded-lg hover:bg-emerald-500/25 transition-colors">
            <Plus className="w-4 h-4" /> 添加配置
          </button>
        </div>
      } />

      <div className="flex items-center gap-4 mb-6">
        <div className="relative">
          <button onClick={() => setShowProjectDropdown(!showProjectDropdown)} className="flex items-center gap-2 px-4 py-2 bg-[#1E293B] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] hover:border-emerald-500/30 transition-colors min-w-[200px] justify-between">
            <span>{currentProject?.name || '选择项目'}</span>
            <ChevronDown className="w-4 h-4 text-[#64748B]" />
          </button>
          {showProjectDropdown && (
            <div className="absolute top-full left-0 mt-1 w-full bg-[#1E293B] border border-[#334155] rounded-lg shadow-xl z-20 overflow-hidden">
              {projects.map((p) => (
                <button key={p.id} onClick={() => { setSelectedProjectId(p.id); setShowProjectDropdown(false); }} className={`w-full text-left px-4 py-2 text-sm hover:bg-[#334155] transition-colors ${p.id === selectedProjectId ? 'text-emerald-400' : 'text-[#94A3B8]'}`}>
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 bg-[#1E293B] border border-[#334155] rounded-lg p-1">
          {allEnvs.map((env) => (
            <button key={env} onClick={() => setSelectedEnv(env)} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              selectedEnv === env
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'text-[#64748B] hover:text-[#94A3B8]'
            }`}>
              {envLabel(env)}
            </button>
          ))}
          <button onClick={() => setShowEnvModal(true)} className="px-2 py-1.5 text-xs text-[#64748B] hover:text-emerald-400 transition-colors">
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>

      {!selectedProjectId ? (
        <div className="text-center py-16 text-[#64748B]">
          <FolderPlus className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>请先创建或选择一个项目</p>
        </div>
      ) : (
        <div className="bg-[#1E293B] border border-[#334155] rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#334155]">
                <th className="text-left text-xs font-medium text-[#64748B] px-4 py-3">键名</th>
                <th className="text-left text-xs font-medium text-[#64748B] px-4 py-3">值</th>
                <th className="text-left text-xs font-medium text-[#64748B] px-4 py-3">描述</th>
                <th className="text-left text-xs font-medium text-[#64748B] px-4 py-3">状态</th>
                <th className="text-right text-xs font-medium text-[#64748B] px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {loading && configs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-[#64748B] text-sm">加载中...</td>
                </tr>
              ) : configs.length === 0 || (configs.length === 1 && configs[0].key === '_init') ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-[#64748B] text-sm">此环境下暂无配置项</td>
                </tr>
              ) : (
                configs
                  .filter((c) => c.key !== '_init')
                  .map((config) => (
                  <tr key={config.key} className="border-b border-[#334155]/50 hover:bg-[#0F172A]/50 transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm text-emerald-400">{config.key}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-[#94A3B8]">
                          {config.encrypted ? maskValue(config.value) : (config.value.length > 40 ? config.value.slice(0, 40) + '...' : config.value)}
                        </span>
                        {config.encrypted && <Lock className="w-3.5 h-3.5 text-amber-400" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#64748B]">{config.description || '-'}</td>
                    <td className="px-4 py-3">
                      {config.encrypted ? (
                        <Badge variant="warning">已加密</Badge>
                      ) : (
                        <Badge variant="success">明文</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openCopyModal(config)} className="p-1.5 text-[#64748B] hover:text-sky-400 rounded transition-colors" title="复制配置项">
                          <Copy className="w-4 h-4" />
                        </button>
                        <button onClick={() => openEditModal(config)} className="p-1.5 text-[#64748B] hover:text-emerald-400 rounded transition-colors">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteConfig(config.key)} className="p-1.5 text-[#64748B] hover:text-rose-400 rounded transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showAddModal} onClose={() => { setShowAddModal(false); resetForm(); }} title="添加配置项">
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-[#64748B] mb-1">键名</label>
            <input value={formKey} onChange={(e) => setFormKey(e.target.value)} className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] font-mono focus:outline-none focus:border-emerald-500/50" placeholder="例如: DB_HOST" />
          </div>
          <div>
            <label className="block text-xs text-[#64748B] mb-1">值</label>
            <input value={formValue} onChange={(e) => setFormValue(e.target.value)} className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] font-mono focus:outline-none focus:border-emerald-500/50" placeholder="配置值" />
          </div>
          <div>
            <label className="block text-xs text-[#64748B] mb-1">描述</label>
            <input value={formDesc} onChange={(e) => setFormDesc(e.target.value)} className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] focus:outline-none focus:border-emerald-500/50" placeholder="配置项描述" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" checked={formEncrypted} onChange={(e) => setFormEncrypted(e.target.checked)} className="rounded border-[#334155] bg-[#0F172A] text-emerald-500 focus:ring-emerald-500/50" />
            <label className="text-sm text-[#94A3B8]">加密存储此值</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => { setShowAddModal(false); resetForm(); }} className="px-4 py-2 text-sm text-[#64748B] hover:text-[#F1F5F9] transition-colors">取消</button>
            <button onClick={handleAddConfig} className="px-4 py-2 text-sm bg-emerald-500/15 text-emerald-400 rounded-lg hover:bg-emerald-500/25 transition-colors">添加</button>
          </div>
        </div>
      </Modal>

      <Modal open={showEditModal} onClose={() => { setShowEditModal(false); setEditingConfig(null); resetForm(); }} title={`编辑: ${editingConfig?.key}`}>
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-[#64748B] mb-1">值 {editingConfig?.encrypted && '(留空保持原值)'}</label>
            <input value={formValue} onChange={(e) => setFormValue(e.target.value)} className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] font-mono focus:outline-none focus:border-emerald-500/50" placeholder="配置值" />
          </div>
          <div>
            <label className="block text-xs text-[#64748B] mb-1">描述</label>
            <input value={formDesc} onChange={(e) => setFormDesc(e.target.value)} className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] focus:outline-none focus:border-emerald-500/50" placeholder="配置项描述" />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" checked={formEncrypted} onChange={(e) => setFormEncrypted(e.target.checked)} className="rounded border-[#334155] bg-[#0F172A] text-emerald-500 focus:ring-emerald-500/50" />
            <label className="text-sm text-[#94A3B8]">加密存储此值</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => { setShowEditModal(false); setEditingConfig(null); resetForm(); }} className="px-4 py-2 text-sm text-[#64748B] hover:text-[#F1F5F9] transition-colors">取消</button>
            <button onClick={handleEditConfig} className="px-4 py-2 text-sm bg-emerald-500/15 text-emerald-400 rounded-lg hover:bg-emerald-500/25 transition-colors">保存</button>
          </div>
        </div>
      </Modal>

      <Modal open={showProjectModal} onClose={() => setShowProjectModal(false)} title="新建项目">
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-[#64748B] mb-1">项目名称</label>
            <input value={projectName} onChange={(e) => setProjectName(e.target.value)} className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] focus:outline-none focus:border-emerald-500/50" placeholder="例如: 用户服务" />
          </div>
          <div>
            <label className="block text-xs text-[#64748B] mb-1">描述</label>
            <input value={projectDesc} onChange={(e) => setProjectDesc(e.target.value)} className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] focus:outline-none focus:border-emerald-500/50" placeholder="项目描述" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowProjectModal(false)} className="px-4 py-2 text-sm text-[#64748B] hover:text-[#F1F5F9] transition-colors">取消</button>
            <button onClick={handleCreateProject} className="px-4 py-2 text-sm bg-emerald-500/15 text-emerald-400 rounded-lg hover:bg-emerald-500/25 transition-colors">创建</button>
          </div>
        </div>
      </Modal>

      <Modal open={showEnvModal} onClose={() => setShowEnvModal(false)} title="添加环境">
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-[#64748B] mb-1">环境名称</label>
            <input value={envName} onChange={(e) => setEnvName(e.target.value)} className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] focus:outline-none focus:border-emerald-500/50" placeholder="例如: staging" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowEnvModal(false)} className="px-4 py-2 text-sm text-[#64748B] hover:text-[#F1F5F9] transition-colors">取消</button>
            <button onClick={handleAddEnv} className="px-4 py-2 text-sm bg-emerald-500/15 text-emerald-400 rounded-lg hover:bg-emerald-500/25 transition-colors">添加</button>
          </div>
        </div>
      </Modal>

      <Modal open={showCopyModal} onClose={closeCopyModal} title="复制配置项">
        <div className="space-y-4">
          <div className="bg-[#0F172A] border border-[#334155] rounded-lg p-3">
            <div className="text-xs text-[#64748B] mb-1.5">源配置项</div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-emerald-400">{copySource?.key}</span>
              {copySource?.encrypted ? (
                <Badge variant="warning">已加密</Badge>
              ) : (
                <Badge variant="success">明文</Badge>
              )}
            </div>
            <div className="text-xs text-[#64748B] mt-1.5">{copySource?.description || '无描述'}</div>
          </div>

          <div>
            <label className="block text-xs text-[#64748B] mb-1">目标项目</label>
            <select
              value={copyTargetProjectId}
              onChange={(e) => onCopyTargetProjectChange(e.target.value)}
              className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] focus:outline-none focus:border-emerald-500/50"
            >
              <option value="" disabled>选择目标项目</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#64748B] mb-1">目标环境</label>
            <input
              list="copy-env-list"
              value={copyTargetEnv}
              onChange={(e) => onCopyTargetEnvChange(e.target.value)}
              className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] focus:outline-none focus:border-emerald-500/50"
              placeholder="输入或选择环境名称"
            />
            <datalist id="copy-env-list">
              {copyAllTargetEnvs.map((env) => (
                <option key={env} value={env} />
              ))}
            </datalist>
            <p className="text-[10px] text-[#64748B] mt-1">若目标项目无此环境，将自动创建后再复制</p>
          </div>

          {copyConflict && (
            <div className="space-y-3">
              <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-300">目标环境中已存在同名配置项 “{copySource?.key}”，请选择处理方式</p>
              </div>
              <div className="space-y-2">
                <label className="flex items-start gap-2 text-sm text-[#94A3B8] cursor-pointer p-2 rounded-lg hover:bg-[#0F172A]/50 transition-colors">
                  <input type="radio" name="copy-strategy" checked={copyStrategy === 'skip'} onChange={() => setCopyStrategy('skip')} className="mt-0.5 text-emerald-500 bg-[#0F172A] border-[#334155] focus:ring-emerald-500/50" />
                  <div>
                    <div className="text-[#F1F5F9]">跳过</div>
                    <div className="text-[10px] text-[#64748B]">保留目标环境中的原配置，不做改动</div>
                  </div>
                </label>
                <label className="flex items-start gap-2 text-sm text-[#94A3B8] cursor-pointer p-2 rounded-lg hover:bg-[#0F172A]/50 transition-colors">
                  <input type="radio" name="copy-strategy" checked={copyStrategy === 'overwrite'} onChange={() => setCopyStrategy('overwrite')} className="mt-0.5 text-emerald-500 bg-[#0F172A] border-[#334155] focus:ring-emerald-500/50" />
                  <div>
                    <div className="text-[#F1F5F9]">覆盖</div>
                    <div className="text-[10px] text-[#64748B]">用源配置替换目标环境中的同名配置项</div>
                  </div>
                </label>
                <label className="flex items-start gap-2 text-sm text-[#94A3B8] cursor-pointer p-2 rounded-lg hover:bg-[#0F172A]/50 transition-colors">
                  <input type="radio" name="copy-strategy" checked={copyStrategy === 'rename'} onChange={() => setCopyStrategy('rename')} className="mt-0.5 text-emerald-500 bg-[#0F172A] border-[#334155] focus:ring-emerald-500/50" />
                  <div>
                    <div className="text-[#F1F5F9]">重命名</div>
                    <div className="text-[10px] text-[#64748B]">以新键名复制到目标环境</div>
                  </div>
                </label>
              </div>
              {copyStrategy === 'rename' && (
                <div>
                  <label className="block text-xs text-[#64748B] mb-1">新键名</label>
                  <input
                    value={copyNewKey}
                    onChange={(e) => setCopyNewKey(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F172A] border border-[#334155] rounded-lg text-sm text-[#F1F5F9] font-mono focus:outline-none focus:border-emerald-500/50"
                    placeholder="例如: DB_HOST_BACKUP"
                  />
                </div>
              )}
            </div>
          )}

          {copyError && <p className="text-xs text-rose-400">{copyError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={closeCopyModal} className="px-4 py-2 text-sm text-[#64748B] hover:text-[#F1F5F9] transition-colors">取消</button>
            {copyConflict ? (
              <button
                onClick={handleCopyConfirm}
                disabled={copySubmitting}
                className="px-4 py-2 text-sm bg-emerald-500/15 text-emerald-400 rounded-lg hover:bg-emerald-500/25 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {copySubmitting ? '处理中...' : '确认复制'}
              </button>
            ) : (
              <button
                onClick={handleCopyConfig}
                disabled={copySubmitting || !copyTargetProjectId || !copyTargetEnv.trim()}
                className="px-4 py-2 text-sm bg-emerald-500/15 text-emerald-400 rounded-lg hover:bg-emerald-500/25 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {copySubmitting ? '处理中...' : '复制'}
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
