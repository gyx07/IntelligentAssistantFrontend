import { Cpu, WarningCircle } from '@phosphor-icons/react'
import { Select, Spinner } from '@radix-ui/themes'
import type { ChatModelDescriptor } from '../../types/api'

interface ModelSelectorProps {
  models: ChatModelDescriptor[]
  value: string
  disabled: boolean
  loading: boolean
  failed: boolean
  onChange: (modelId: string) => void
}

export function ModelSelector({
  models,
  value,
  disabled,
  loading,
  failed,
  onChange,
}: ModelSelectorProps) {
  const selectedModel = models.find((model) => model.id === value)

  if (loading) {
    return (
      <div className="model-selector-state" aria-live="polite">
        <Spinner size="1" />
        <span>加载回答模型</span>
      </div>
    )
  }

  if (failed) {
    return (
      <div
        className="model-selector-state is-error"
        title="模型目录加载失败，将使用服务端默认模型"
      >
        <WarningCircle weight="fill" />
        <span>使用默认模型</span>
      </div>
    )
  }

  return (
    <div className="model-selector">
      <Cpu weight="duotone" aria-hidden="true" />
      <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
        <Select.Trigger
          variant="soft"
          aria-label="选择回答模型"
          title="选择本次回答使用的模型"
          placeholder="选择模型"
        >
          {selectedModel?.display_name ?? '选择模型'}
        </Select.Trigger>
        <Select.Content
          className="model-select-content"
          position="popper"
          align="end"
          sideOffset={8}
        >
          {models.map((model) => (
            <Select.Item
              key={model.id}
              value={model.id}
              disabled={!model.available}
              textValue={model.display_name}
              title={
                model.available ? model.description : '当前服务未配置'
              }
            >
              <span className="model-option-name">{model.display_name}</span>
              {model.is_default && (
                <span className="model-option-default">默认</span>
              )}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
    </div>
  )
}
