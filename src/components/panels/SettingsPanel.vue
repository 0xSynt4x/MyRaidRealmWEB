<template>
  <div class="settings-panel">
    <div class="settings-tabs">
      <button :class="{ active: currentTab === 'ui' }" @click="currentTab = 'ui'">
        <i class="ti ti-palette"></i> {{ t('settings.tab.ui') }}
      </button>
      <button :class="{ active: currentTab === 'features' }" @click="currentTab = 'features'">
        <i class="ti ti-adjustments"></i> {{ t('settings.tab.features') }}
      </button>
      <button :class="{ active: currentTab === 'textToImage' }" @click="currentTab = 'textToImage'">
        {{ t('settings.tab.textToImage') }}
      </button>
      <button :class="{ active: currentTab === 'api' }" @click="currentTab = 'api'">
        {{ t('settings.tab.api') }}
      </button>
      <button
        v-if="!props.hideWorldbookTab"
        :class="{ active: currentTab === 'worldbook' }"
        @click="currentTab = 'worldbook'"
      >
        {{ t('settings.tab.worldbookManager') }}
      </button>
      <button :class="{ active: currentTab === 'archive' }" @click="currentTab = 'archive'">
        {{ t('settings.tab.archiveManager') }}
      </button>
      <button class="declaration-tab-btn" :title="t('settings.tab.declaration')" @click="showDeclaration = true">
        <i class="ti ti-certificate"></i>
      </button>
    </div>

    <!-- 声明弹窗 -->
    <DeclarationModal :visible="showDeclaration" @close="showDeclaration = false" />

    <!-- ==================== 界面设置标签页（重新设计） ==================== -->
    <div v-show="currentTab === 'ui'" class="ui-settings">
      <!-- ─── 外观 ─── -->
      <div class="setting-card ui-card">
        <h3 class="card-title"><i class="ti ti-palette"></i>{{ t('settings.card.appearance') }}</h3>

        <div class="language-spotlight">
          <div class="language-spotlight-head">
            <div class="language-spotlight-title-row">
              <span class="language-spotlight-title">
                <i class="ti ti-language"></i>
                {{ t('settings.languageSectionTitle') }}
              </span>
            </div>
          </div>

          <div class="chip-group language-chip-group">
            <button :class="['chip', { active: locale === 'zh-CN' }]" @click="locale = 'zh-CN'">
              {{ t('common.language.zh-CN') }}
            </button>
            <button :class="['chip', { active: locale === 'en' }]" @click="locale = 'en'">
              {{ t('common.language.en') }}
            </button>
          </div>
        </div>

        <div class="setting-row stacked">
          <span class="row-label">{{ t('settings.theme') }}</span>
          <div class="chip-group">
            <button
              type="button"
              :class="['chip', { active: theme === 'light' }]"
              :title="t('settings.theme.light')"
              :aria-label="t('settings.theme.light')"
              @click.stop="handleThemeChange('light')"
            >
              <i class="ti ti-sun"></i>
            </button>
            <button
              type="button"
              :class="['chip', { active: theme === 'dark' }]"
              :title="t('settings.theme.dark')"
              :aria-label="t('settings.theme.dark')"
              @click.stop="handleThemeChange('dark')"
            >
              <i class="ti ti-moon"></i>
            </button>
            <button
              type="button"
              :class="['chip', { active: theme === 'steelcool' }]"
              :title="t('settings.theme.steelcool')"
              :aria-label="t('settings.theme.steelcool')"
              @click.stop="handleThemeChange('steelcool')"
            >
              <i class="ti ti-cube"></i>
            </button>
            <button
              type="button"
              :class="['chip', { active: theme === 'solarized' }]"
              :title="t('settings.theme.solarized')"
              :aria-label="t('settings.theme.solarized')"
              @click.stop="handleThemeChange('solarized')"
            >
              <i class="ti ti-solar-panel"></i>
            </button>
            <button
              type="button"
              :class="['chip', { active: theme === 'everforest1980s' }]"
              :title="t('settings.theme.everforest1980s')"
              :aria-label="t('settings.theme.everforest1980s')"
              @click.stop="handleThemeChange('everforest1980s')"
            >
              <i class="ti ti-seedling"></i>
            </button>
            <button
              type="button"
              :class="['chip', { active: theme === 'wuxia' }]"
              :title="t('settings.theme.wuxia')"
              :aria-label="t('settings.theme.wuxia')"
              @click.stop="handleThemeChange('wuxia')"
            >
              <i class="ti ti-certificate"></i>
            </button>
          </div>
        </div>

        <div class="setting-row stacked">
          <span class="row-label">{{ t('settings.font') }}</span>
          <div class="chip-group">
            <button
              :class="['chip', { active: fontFamily === 'yahei' }]"
              style="font-family: 'Microsoft YaHei', '微软雅黑', sans-serif"
              @click="fontFamily = 'yahei'"
            >
              {{ t('settings.font.yahei') }}
            </button>
            <button
              :class="['chip', { active: fontFamily === 'source-han-sans' }]"
              style="font-family: 'Noto Sans CJK', 'Source Han Sans SC', 'Noto Sans SC', sans-serif"
              @click="fontFamily = 'source-han-sans'"
            >
              {{ t('settings.font.source-han-sans') }}
            </button>
            <button
              :class="['chip', { active: fontFamily === 'lxgw-hazy' }]"
              style="font-family: 'LXGW 975 HazyGo SC 500W', sans-serif"
              @click="fontFamily = 'lxgw-hazy'"
            >
              {{ t('settings.font.lxgw-hazy') }}
            </button>
            <button
              :class="['chip', { active: fontFamily === 'hanchan' }]"
              style="font-family: '寒蝉半圆体', sans-serif"
              @click="fontFamily = 'hanchan'"
            >
              {{ t('settings.font.hanchan') }}
            </button>
            <button
              :class="['chip', { active: fontFamily === 'shanggu' }]"
              style="font-family: 'Shanggu Round', sans-serif"
              @click="fontFamily = 'shanggu'"
            >
              {{ t('settings.font.shanggu') }}
            </button>
          </div>
        </div>
      </div>

      <!-- ─── 排版 ─── -->
      <div class="setting-card ui-card">
        <h3 class="card-title"><i class="ti ti-text-size"></i>{{ t('settings.card.typography') }}</h3>

        <div class="setting-row slider-row">
          <span class="row-label">{{ t('settings.uiFont') }}</span>
          <div class="slider-inline">
            <input v-model.number="fontSize" type="range" min="1" max="5" step="1" class="range-slider" />
          </div>
          <span class="row-value">{{ fontSizeLabels[fontSize] }}</span>
        </div>

        <div class="setting-row slider-row">
          <span class="row-label">{{ t('settings.contentFont') }}</span>
          <div class="slider-inline">
            <input v-model.number="contentFontSize" type="range" min="1" max="5" step="1" class="range-slider" />
          </div>
          <span class="row-value">{{ fontSizeLabels[contentFontSize] }}</span>
        </div>

        <div class="setting-row slider-row">
          <span class="row-label">{{ t('settings.lineHeight') }}</span>
          <div class="slider-inline">
            <input v-model.number="lineHeight" type="range" min="1" max="5" step="1" class="range-slider" />
          </div>
          <span class="row-value">{{ lineHeightLabels[lineHeight] }}</span>
        </div>
      </div>

      <!-- ─── 背景图 ─── -->
      <div class="setting-card ui-card">
        <h3 class="card-title"><i class="ti ti-photo"></i>{{ t('settings.card.backgroundImage') }}</h3>

        <!-- 已有图片 -->
        <template v-if="backgroundImage.imageUrl">
          <div class="bg-preview-row">
            <div class="bg-thumb">
              <img :src="backgroundImage.imageUrl" :alt="t('settings.backgroundPreviewAlt')" />
              <button class="bg-remove-btn" :title="t('settings.removeBackgroundImage')" @click="removeBackgroundImage">
                <i class="ti ti-x"></i>
              </button>
            </div>
            <div class="bg-controls">
              <div class="bg-ctrl-row">
                <span class="bg-ctrl-label">{{ t('settings.opacity') }}</span>
                <input
                  v-model.number="backgroundImage.opacity"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  class="range-slider sm"
                />
                <span class="bg-ctrl-val">{{ backgroundImage.opacity }}%</span>
              </div>
              <div class="bg-option-row">
                <div class="chip-group sm">
                  <button
                    v-for="s in ['cover', 'contain', 'auto'] as const"
                    :key="s"
                    :class="['chip mini', { active: backgroundImage.size === s }]"
                    @click="backgroundImage.size = s"
                  >
                    {{ backgroundSizeLabelMap[s] }}
                  </button>
                </div>
                <div class="chip-group sm">
                  <button
                    v-for="p in ['top', 'center', 'bottom'] as const"
                    :key="p"
                    :class="['chip mini', { active: backgroundImage.position === p }]"
                    @click="backgroundImage.position = p"
                  >
                    {{ backgroundPositionLabelMap[p] }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- 无图片 -->
        <template v-else>
          <div class="bg-upload-row">
            <label class="upload-btn">
              <i class="ti ti-upload"></i>
              <span>{{ t('settings.upload') }}</span>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                @change="handleImageUpload"
              />
            </label>
            <div class="url-input-group">
              <input
                v-model="imageUrlInput"
                type="text"
                :placeholder="t('settings.pasteImageUrl')"
                class="url-input"
                @keyup.enter="handleUrlInput"
              />
              <button class="url-confirm-btn" :disabled="!imageUrlInput.trim()" @click="handleUrlInput">
                <i class="ti ti-check"></i>
              </button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- ==================== 功能设置标签页 ==================== -->
    <div v-show="currentTab === 'features'" class="ui-settings">
      <!-- ─── 功能 ─── -->
      <div class="setting-card ui-card">
        <h3 class="card-title"><i class="ti ti-adjustments"></i>{{ t('settings.card.features') }}</h3>

        <!-- 自动滚动 -->
        <div class="setting-row">
          <span class="row-label">{{ t('settings.autoScroll') }}</span>
          <label class="toggle-switch">
            <input v-model="autoScroll" type="checkbox" />
            <span class="toggle-track"></span>
          </label>
        </div>

        <!-- 界面渲染层数 -->
        <div class="setting-row">
          <span class="row-label">{{ t('settings.renderWindow') }}</span>
          <input
            v-model.number="renderWindow"
            class="api-first-token-timeout-input"
            type="number"
            :min="RENDER_WINDOW_MIN"
            :max="RENDER_WINDOW_MAX"
            step="50"
            @change="commitRenderWindow"
          />
          <span class="row-value status">{{ t('settings.renderWindowHint') }}</span>
        </div>

        <!-- AI 请求结束提示音 -->
        <div class="setting-row">
          <span class="row-label">{{ t('settings.featureSoundEnabled') }}</span>
          <label class="toggle-switch">
            <input v-model="featureSoundEnabled" type="checkbox" />
            <span class="toggle-track"></span>
          </label>
        </div>

        <!-- 在线模式 -->
        <div class="setting-row">
          <span class="row-label">
            {{ t('settings.onlineMode') }}
            <a
              href="https://discord.com/channels/1134557553011998840/1460568392317669468"
              target="_blank"
              rel="noopener noreferrer"
              class="help-link"
              :title="t('settings.onlineModeHelp')"
            >
              <i class="ti ti-help-circle"></i>
            </a>
          </span>
          <div class="inline-toggle-group">
            <label class="toggle-switch">
              <input
                :checked="onlineModeEnabled"
                type="checkbox"
                @change="handleOnlineModeToggle(!onlineModeEnabled)"
              />
              <span class="toggle-track"></span>
            </label>
          </div>
        </div>

        <!-- 生存系统 -->
        <div class="setting-row">
          <span class="row-label">{{ t('settings.survivalSystem') }}</span>
          <div class="seg-control">
            <input
              id="survival-off"
              type="radio"
              name="survival"
              value="关闭"
              :checked="survivalModeFromStatData === '关闭'"
              @change="handleSurvivalModeChange('关闭')"
            />
            <label for="survival-off">{{ t('settings.survival.off') }}</label>
            <input
              id="survival-basic"
              type="radio"
              name="survival"
              value="基础模式"
              :checked="survivalModeFromStatData === '基础模式'"
              @change="handleSurvivalModeChange('基础模式')"
            />
            <label for="survival-basic">{{ t('settings.survival.basic') }}</label>
            <input
              id="survival-full"
              type="radio"
              name="survival"
              value="生存模式"
              :checked="survivalModeFromStatData === '生存模式'"
              @change="handleSurvivalModeChange('生存模式')"
            />
            <label for="survival-full">{{ t('settings.survival.full') }}</label>
            <span class="seg-indicator"></span>
          </div>
          <span class="row-value status">{{
            survivalModeFromStatData === '关闭'
              ? t('settings.survival.summary.off')
              : survivalModeFromStatData === '基础模式'
                ? t('settings.survival.summary.basic')
                : t('settings.survival.summary.full')
          }}</span>
        </div>

        <!-- 世界难度 -->
        <div class="setting-row stacked">
          <span class="row-label">{{ t('settings.worldDifficulty') }}</span>
          <div class="chip-group">
            <button
              v-for="difficulty in WORLD_DIFFICULTIES"
              :key="difficulty"
              type="button"
              :class="['chip', { active: worldDifficulty === difficulty }]"
              @click="handleWorldDifficultyChange(difficulty)"
            >
              {{ worldDifficultyLabelMap[difficulty] }}
            </button>
          </div>
          <span class="row-value status">{{ t('settings.worldDifficulty.alwaysOnRule') }}</span>
        </div>

        <!-- 正文请求次数 -->
        <div class="setting-row">
          <span class="row-label">{{ t('settings.bodyRequestCount') }}</span>
          <input
            v-model.number="bodyRequestCount"
            class="api-first-token-timeout-input"
            type="number"
            :min="BODY_REQUEST_COUNT_MIN"
            :max="BODY_REQUEST_COUNT_MAX"
            step="1"
            @change="commitBodyRequestCount"
          />
          <span class="row-value status">{{ t('settings.bodyRequestCountHint') }}</span>
        </div>

        <!-- 选项点击行为 -->
        <div class="setting-row">
          <span class="row-label">{{ t('settings.optionClick') }}</span>
          <div class="seg-control">
            <input
              id="action-replace"
              type="radio"
              name="action-behavior"
              value="replace"
              :checked="actionOptionBehavior === 'replace'"
              @change="actionOptionBehavior = 'replace'"
            />
            <label for="action-replace">{{ t('settings.optionBehavior.replace') }}</label>
            <input
              id="action-append"
              type="radio"
              name="action-behavior"
              value="append"
              :checked="actionOptionBehavior === 'append'"
              @change="actionOptionBehavior = 'append'"
            />
            <label for="action-append">{{ t('settings.optionBehavior.append') }}</label>
            <span class="seg-indicator"></span>
          </div>
          <span class="row-value status">{{
            actionOptionBehavior === 'replace'
              ? t('settings.optionBehavior.replaceSummary')
              : t('settings.optionBehavior.appendSummary')
          }}</span>
        </div>
      </div>

      <!-- ─── 上下文裁剪 ─── -->
      <div class="setting-card ui-card">
        <h3 class="card-title"><i class="ti ti-cut"></i>{{ t('settings.snapshotTrim.title') }}</h3>

        <fieldset class="snapshot-trim-player-data-group">
          <legend class="snapshot-trim-group-title">
            {{ t('settings.snapshotTrim.playerDataTitle') }}
          </legend>
          <p id="snapshot-player-data-hint" class="card-hint">{{
            t('settings.snapshotTrim.playerDataHint')
          }}</p>

          <div class="snapshot-trim-row">
            <label for="snapshot-send-player-skills" class="snapshot-trim-label">{{
              t('settings.snapshotTrim.sendPlayerSkills')
            }}</label>
            <label class="toggle-switch">
              <input
                id="snapshot-send-player-skills"
                v-model="snapshotTrim.sendPlayerSkills"
                type="checkbox"
                aria-describedby="snapshot-player-data-hint"
              />
              <span class="toggle-track"></span>
            </label>
          </div>

          <div class="snapshot-trim-row">
            <label for="snapshot-send-player-items" class="snapshot-trim-label">{{
              t('settings.snapshotTrim.sendPlayerItems')
            }}</label>
            <label class="toggle-switch">
              <input
                id="snapshot-send-player-items"
                v-model="snapshotTrim.sendPlayerItems"
                type="checkbox"
                aria-describedby="snapshot-player-data-hint"
              />
              <span class="toggle-track"></span>
            </label>
          </div>
        </fieldset>

        <div class="snapshot-trim-npc-group">
          <div class="snapshot-trim-row">
            <span class="snapshot-trim-label">{{ t('settings.snapshotTrim.trimNpc') }}</span>
            <label class="toggle-switch">
              <input v-model="snapshotTrim.trimNpc" type="checkbox" />
              <span class="toggle-track"></span>
            </label>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 文生图标签页 ==================== -->
    <div v-show="currentTab === 'textToImage'" class="ui-settings">
      <ImageGenerationSettingsCard />
    </div>

    <!-- ==================== API 配置标签页 ==================== -->
    <div v-show="currentTab === 'api'" class="api-dashboard">
      <div class="dash-card compact">
        <div class="card-header">
          <i class="ti ti-server"></i>
          <span>{{ t('settings.apiList') }}</span>
          <button class="inline-icon-btn ui-icon-btn" @click="handleAddApi">
            <i class="ti ti-plus"></i>
          </button>
        </div>
        <p class="api-header-desc">{{ t('settings.apiListDesc') }}</p>

        <div class="api-list">
          <div v-for="(api, index) in apiPool" :key="api.id" class="api-item">
            <div class="api-item-head">
              <button class="api-item-title" @click="toggleCollapse(index)">
                <i :class="['ti', api.collapsed ? 'ti-chevron-right' : 'ti-chevron-down']"></i>
                <span>{{ t('settings.apiCardTitle', { index: index + 1 }) }}</span>
                <small v-if="api.model">{{ api.model }}</small>
              </button>
              <div class="api-item-actions">
                <button class="inline-icon-btn ui-icon-btn" :disabled="index === 0" @click="moveApiUp(index)">
                  <i class="ti ti-arrow-up"></i>
                </button>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="index === apiPool.length - 1"
                  @click="moveApiDown(index)"
                >
                  <i class="ti ti-arrow-down"></i>
                </button>
                <button class="inline-icon-btn ui-icon-btn" @click="duplicateApiAndPersist(index)">
                  <i class="ti ti-copy"></i>
                </button>
                <button
                  class="inline-icon-btn danger ui-icon-btn"
                  :disabled="apiPool.length <= 1"
                  @click="removeApiAndDetach(index)"
                >
                  <i class="ti ti-trash"></i>
                </button>
              </div>
            </div>

            <div v-if="!api.collapsed" class="api-item-body">
              <div class="config-grid">
                <div class="config-row">
                  <label><i class="ti ti-cloud"></i></label>
                  <select v-model="api.source" @change="handleCardSourceChange(index)">
                    <option value="openai_compatible">OpenAI</option>
                    <option value="mmsp">MMSP</option>
                  </select>
                </div>

                <div class="config-row full">
                  <label><i class="ti ti-link"></i></label>
                  <input v-model="api.apiurl" type="text" :placeholder="t('settings.apiUrlPlaceholder')" />
                </div>

                <div class="config-row full">
                  <label><i class="ti ti-key"></i></label>
                  <input v-model="api.key" type="password" :placeholder="t('settings.apiKeyPlaceholder')" />
                </div>

                <div class="config-row full">
                  <label><i class="ti ti-cpu"></i></label>
                  <select v-if="api.availableModels.length > 0" v-model="api.model" class="model-select">
                    <option value="" disabled>{{ t('settings.selectModel') }}</option>
                    <option v-for="model in api.availableModels" :key="model" :value="model">{{ model }}</option>
                  </select>
                  <input
                    v-else
                    v-model="api.model"
                    type="text"
                    :placeholder="t('settings.modelPlaceholder')"
                    class="model-select"
                  />
                  <button
                    class="inline-icon-btn ui-icon-btn"
                    :disabled="isLoadingById[api.id]"
                    @click="fetchModels(index, api.id)"
                  >
                    <i :class="['ti', isLoadingById[api.id] ? 'ti-loader-2 ti-spin' : 'ti-download']"></i>
                  </button>
                </div>
              </div>

              <div class="action-row-combined">
                <button class="icon-btn primary save-btn-inline" @click="saveApiCard(index)">
                  <i class="ti ti-check"></i>
                  <span>{{ t('settings.saveThisApi') }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="saveResult" :class="['result-bar', saveResult.success ? 'success' : 'error']">
          <i :class="['ti', saveResult.success ? 'ti-circle-check' : 'ti-circle-x']"></i>
          <span>{{ saveResult.message }}</span>
        </div>
      </div>

      <div class="dash-card compact">
        <div class="card-header">
          <i class="ti ti-adjustments"></i>
          <span>{{ t('settings.apiUsageTitle') }}</span>
        </div>
        <p class="api-header-desc">{{ t('settings.apiUsageDesc') }}</p>

        <div class="api-role-block">
          <div class="api-role-head">
            <span>{{ t('settings.mainApiRoleLabel') }}</span>
            <small>{{ t('settings.mainApiRoleHint') }}</small>
          </div>
          <div class="api-role-list">
            <div
              v-for="api in mainApiOrderedPool"
              :key="api.id"
              :class="['api-role-row', { active: mainApiIds.includes(api.id) }]"
            >
              <button class="api-role-toggle" @click="toggleMainApiSelection(api.id)">
                <span class="api-role-check"><i class="ti ti-check"></i></span>
                <span>{{ apiPoolLabel(api, apiPool.indexOf(api)) }}</span>
              </button>
              <template v-if="mainApiIds.includes(api.id)">
                <span class="api-role-order">
                  {{ t('settings.apiOrderBadge', { index: mainApiIds.indexOf(api.id) + 1 }) }}
                </span>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="mainApiIds.indexOf(api.id) === 0"
                  @click="moveMainApiSelection(mainApiIds.indexOf(api.id), -1)"
                >
                  <i class="ti ti-arrow-up"></i>
                </button>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="mainApiIds.indexOf(api.id) === mainApiIds.length - 1"
                  @click="moveMainApiSelection(mainApiIds.indexOf(api.id), 1)"
                >
                  <i class="ti ti-arrow-down"></i>
                </button>
              </template>
            </div>
          </div>
        </div>

        <div class="api-role-block">
          <div class="api-role-head">
            <span>{{ t('settings.assistantApiRoleLabel') }}</span>
            <small>{{ t('settings.assistantApiRoleHint') }}</small>
          </div>
          <div class="api-role-list">
            <div
              v-for="api in assistantApiOrderedPool"
              :key="api.id"
              :class="['api-role-row', { active: assistantApiIds.includes(api.id) }]"
            >
              <button class="api-role-toggle" @click="toggleAssistantApiSelection(api.id)">
                <span class="api-role-check"><i class="ti ti-check"></i></span>
                <span>{{ apiPoolLabel(api, apiPool.indexOf(api)) }}</span>
              </button>
              <template v-if="assistantApiIds.includes(api.id)">
                <span class="api-role-order">
                  {{ t('settings.apiOrderBadge', { index: assistantApiIds.indexOf(api.id) + 1 }) }}
                </span>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="assistantApiIds.indexOf(api.id) === 0"
                  @click="moveAssistantApiSelection(assistantApiIds.indexOf(api.id), -1)"
                >
                  <i class="ti ti-arrow-up"></i>
                </button>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="assistantApiIds.indexOf(api.id) === assistantApiIds.length - 1"
                  @click="moveAssistantApiSelection(assistantApiIds.indexOf(api.id), 1)"
                >
                  <i class="ti ti-arrow-down"></i>
                </button>
              </template>
            </div>
          </div>
        </div>

        <div class="api-role-block">
          <div class="api-role-head">
            <span>{{ t('settings.lotteryApiRoleLabel') }}</span>
            <small>{{ t('settings.lotteryApiRoleHint') }}</small>
          </div>
          <div class="api-role-list">
            <div
              v-for="api in lotteryApiOrderedPool"
              :key="api.id"
              :class="['api-role-row', { active: lotteryApiIds.includes(api.id) }]"
            >
              <button class="api-role-toggle" @click="toggleLotteryApiSelection(api.id)">
                <span class="api-role-check"><i class="ti ti-check"></i></span>
                <span>{{ apiPoolLabel(api, apiPool.indexOf(api)) }}</span>
              </button>
              <template v-if="lotteryApiIds.includes(api.id)">
                <span class="api-role-order">
                  {{ t('settings.apiOrderBadge', { index: lotteryApiIds.indexOf(api.id) + 1 }) }}
                </span>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="lotteryApiIds.indexOf(api.id) === 0"
                  @click="moveLotteryApiSelection(lotteryApiIds.indexOf(api.id), -1)"
                >
                  <i class="ti ti-arrow-up"></i>
                </button>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="lotteryApiIds.indexOf(api.id) === lotteryApiIds.length - 1"
                  @click="moveLotteryApiSelection(lotteryApiIds.indexOf(api.id), 1)"
                >
                  <i class="ti ti-arrow-down"></i>
                </button>
              </template>
            </div>
          </div>
        </div>

        <div class="api-role-block">
          <div class="api-role-head">
            <span>{{ t('settings.mapApiRoleLabel') }}</span>
            <small>{{ t('settings.mapApiRoleHint') }}</small>
          </div>
          <div class="api-role-list">
            <div
              v-for="api in mapApiOrderedPool"
              :key="api.id"
              :class="['api-role-row', { active: mapApiIds.includes(api.id) }]"
            >
              <button class="api-role-toggle" @click="toggleMapApiSelection(api.id)">
                <span class="api-role-check"><i class="ti ti-check"></i></span>
                <span>{{ apiPoolLabel(api, apiPool.indexOf(api)) }}</span>
              </button>
              <template v-if="mapApiIds.includes(api.id)">
                <span class="api-role-order">
                  {{ t('settings.apiOrderBadge', { index: mapApiIds.indexOf(api.id) + 1 }) }}
                </span>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="mapApiIds.indexOf(api.id) === 0"
                  @click="moveMapApiSelection(mapApiIds.indexOf(api.id), -1)"
                >
                  <i class="ti ti-arrow-up"></i>
                </button>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="mapApiIds.indexOf(api.id) === mapApiIds.length - 1"
                  @click="moveMapApiSelection(mapApiIds.indexOf(api.id), 1)"
                >
                  <i class="ti ti-arrow-down"></i>
                </button>
              </template>
            </div>
          </div>
        </div>

        <div class="api-role-block">
          <div class="api-role-head">
            <span>{{ t('settings.reviewApiRoleLabel') }}</span>
            <small>{{ t('settings.reviewApiRoleHint') }}</small>
          </div>
          <div class="api-role-list">
            <div
              v-for="api in reviewApiOrderedPool"
              :key="api.id"
              :class="['api-role-row', { active: reviewApiIds.includes(api.id) }]"
            >
              <button class="api-role-toggle" @click="toggleReviewApiSelection(api.id)">
                <span class="api-role-check"><i class="ti ti-check"></i></span>
                <span>{{ apiPoolLabel(api, apiPool.indexOf(api)) }}</span>
              </button>
              <template v-if="reviewApiIds.includes(api.id)">
                <span class="api-role-order">
                  {{ t('settings.apiOrderBadge', { index: reviewApiIds.indexOf(api.id) + 1 }) }}
                </span>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="reviewApiIds.indexOf(api.id) === 0"
                  @click="moveReviewApiSelection(reviewApiIds.indexOf(api.id), -1)"
                >
                  <i class="ti ti-arrow-up"></i>
                </button>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="reviewApiIds.indexOf(api.id) === reviewApiIds.length - 1"
                  @click="moveReviewApiSelection(reviewApiIds.indexOf(api.id), 1)"
                >
                  <i class="ti ti-arrow-down"></i>
                </button>
              </template>
            </div>
          </div>
        </div>

        <div class="api-role-block">
          <div class="api-role-head">
            <span>{{ t('settings.reviseApiRoleLabel') }}</span>
            <small>{{ t('settings.reviseApiRoleHint') }}</small>
          </div>
          <div class="api-role-list">
            <div
              v-for="api in reviseApiOrderedPool"
              :key="api.id"
              :class="['api-role-row', { active: reviseApiIds.includes(api.id) }]"
            >
              <button class="api-role-toggle" @click="toggleReviseApiSelection(api.id)">
                <span class="api-role-check"><i class="ti ti-check"></i></span>
                <span>{{ apiPoolLabel(api, apiPool.indexOf(api)) }}</span>
              </button>
              <template v-if="reviseApiIds.includes(api.id)">
                <span class="api-role-order">
                  {{ t('settings.apiOrderBadge', { index: reviseApiIds.indexOf(api.id) + 1 }) }}
                </span>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="reviseApiIds.indexOf(api.id) === 0"
                  @click="moveReviseApiSelection(reviseApiIds.indexOf(api.id), -1)"
                >
                  <i class="ti ti-arrow-up"></i>
                </button>
                <button
                  class="inline-icon-btn ui-icon-btn"
                  :disabled="reviseApiIds.indexOf(api.id) === reviseApiIds.length - 1"
                  @click="moveReviseApiSelection(reviseApiIds.indexOf(api.id), 1)"
                >
                  <i class="ti ti-arrow-down"></i>
                </button>
              </template>
            </div>
          </div>
        </div>

        <div class="api-switch-row">
          <span class="api-switch-label">{{ t('settings.apiAutoRetry') }}</span>
          <label class="toggle-switch">
            <input v-model="apiAutoRetry" type="checkbox" />
            <span class="toggle-track"></span>
          </label>
          <small class="api-switch-hint">{{ t('settings.apiAutoRetryHint') }}</small>
        </div>

        <div class="api-switch-row">
          <span class="api-switch-label">{{ t('settings.apiFirstTokenTimeout') }}</span>
          <label class="toggle-switch">
            <input v-model="apiFirstTokenTimeout" type="checkbox" />
            <span class="toggle-track"></span>
          </label>
          <small class="api-switch-hint">{{ t('settings.apiFirstTokenTimeoutHint') }}</small>
        </div>

        <div v-if="apiFirstTokenTimeout" class="api-switch-row">
          <span class="api-switch-label">{{ t('settings.apiFirstTokenTimeoutSeconds') }}</span>
          <input
            v-model.number="apiFirstTokenTimeoutSeconds"
            class="api-first-token-timeout-input"
            type="number"
            :min="FIRST_TOKEN_TIMEOUT_MIN_SECONDS"
            :max="FIRST_TOKEN_TIMEOUT_MAX_SECONDS"
            step="1"
            @change="commitFirstTokenTimeoutSeconds"
          />
          <small class="api-switch-hint">{{ t('settings.apiFirstTokenTimeoutSecondsUnit') }}</small>
        </div>

        <div class="api-switch-row">
          <span class="api-switch-label">{{ t('settings.apiCorsRelay') }}</span>
          <label class="toggle-switch">
            <input v-model="apiCorsRelay" type="checkbox" />
            <span class="toggle-track"></span>
          </label>
          <small class="api-switch-hint">{{ t('settings.apiCorsRelayHint') }}</small>
        </div>
      </div>
    </div>

    <div v-if="!props.hideWorldbookTab" v-show="currentTab === 'worldbook'" class="api-dashboard">
      <section class="panel-section settings-management-panel">
        <div class="worldbook-workspace-shell compact-worldbook-shell">
          <article class="worldbook-entry-list-card worldbook-compact-card">
            <div class="preset-browser-head">
              <div>
                <span class="summary-label">{{ t('contentCenter.worldbook.editableSectionTitle') }}</span>
                <h5>{{ t('contentCenter.worldbook.editableSectionSubtitle') }}</h5>
              </div>
              <div class="button-group-wrap preset-import-actions">
                <button class="primary-btn compact-action-btn" type="button" @click="addEditableEntry">
                  <i class="ti ti-plus"></i>
                  {{ t('contentCenter.worldbook.addEntry') }}
                </button>
                <button class="ghost-btn compact-action-btn" type="button" @click="triggerTavernWorldbookImport">
                  <i class="ti ti-file-import"></i>
                  {{ t('contentCenter.worldbook.importTavernButton') }}
                </button>
              </div>
            </div>

            <input
              ref="tavernWorldbookImportInputRef"
              class="file-input-hidden"
              type="file"
              accept=".json,application/json"
              @change="handleTavernWorldbookFileChange"
            />

            <p v-if="tavernWorldbookImportStatus" class="preset-import-status">
              {{ tavernWorldbookImportStatus }}
            </p>

            <p class="workspace-help-text workspace-help-text--compact">
              {{
                hasSelectedPreset
                  ? t('contentCenter.worldbook.editableHelp')
                  : t('contentCenter.worldbook.noPresetGuidance')
              }}
            </p>

            <div
              v-if="editableWorldbookEntries.length > 0"
              class="worldbook-entry-list compact-worldbook-list"
              role="list"
            >
              <article
                v-for="(entry, index) in editableWorldbookEntries"
                :key="editableEntryKeys[index]"
                :class="['worldbook-entry-item', 'compact-worldbook-item', { active: isEditableEntryExpanded(index) }]"
              >
                <div class="compact-worldbook-item-head">
                  <button type="button" class="compact-worldbook-trigger" @click="toggleEditableEntryPanel(index)">
                    <span class="preset-entry-order compact-order">#{{ index + 1 }}</span>
                    <div class="worldbook-entry-copy compact-worldbook-copy">
                      <div class="compact-worldbook-title-line">
                        <strong>{{ editableEntryTitle(entry) }}</strong>
                        <span
                          :class="[
                            'entry-enabled-badge',
                            'compact-badge',
                            entry.enabled === false ? 'disabled' : 'enabled',
                          ]"
                        >
                          {{ entry.enabled === false ? t('common.disabled') : t('common.enabled') }}
                        </span>
                      </div>
                      <div class="compact-worldbook-meta-line">
                        <span class="tag-chip compact-tag">{{
                          localContentKindLabel(resolveEditableEntryKind(entry))
                        }}</span>
                        <span class="tag-chip compact-tag">{{
                          localContentRouteLabel(resolveEditableEntryRoute(entry))
                        }}</span>
                        <span class="compact-worldbook-preview">{{ editableEntryPreview(entry) }}</span>
                      </div>
                    </div>
                    <i
                      :class="[
                        'ti',
                        isEditableEntryExpanded(index) ? 'ti-chevron-up' : 'ti-chevron-down',
                        'compact-worldbook-chevron',
                      ]"
                    ></i>
                  </button>

                  <div class="worldbook-editor-head-actions compact-worldbook-actions">
                    <label class="toggle-switch compact-toggle-switch">
                      <input
                        :checked="entry.enabled !== false"
                        :aria-label="t('contentCenter.worldbook.toggleLabel', { title: editableEntryTitle(entry) })"
                        type="checkbox"
                        @change="toggleEditableEntry(index, entry.enabled === false)"
                      />
                      <span class="toggle-track"></span>
                    </label>
                    <button
                      class="ghost-btn icon-only-btn compact-icon-btn"
                      type="button"
                      :disabled="index === 0"
                      :title="t('settings.moveUp')"
                      @click="moveEditableEntryUp(index)"
                    >
                      <i class="ti ti-arrow-up"></i>
                    </button>
                    <button
                      class="ghost-btn icon-only-btn compact-icon-btn"
                      type="button"
                      :disabled="index === editableWorldbookEntries.length - 1"
                      :title="t('settings.moveDown')"
                      @click="moveEditableEntryDown(index)"
                    >
                      <i class="ti ti-arrow-down"></i>
                    </button>
                    <button
                      class="ghost-btn icon-only-btn compact-icon-btn danger-btn"
                      type="button"
                      :title="t('settings.delete')"
                      @click="deleteEditableEntry(index)"
                    >
                      <i class="ti ti-trash"></i>
                    </button>
                  </div>
                </div>

                <div v-if="isEditableEntryExpanded(index)" class="compact-worldbook-expand">
                  <div class="worldbook-editor-grid compact-worldbook-editor-grid">
                    <label class="worldbook-field worldbook-field-wide compact-field">
                      <span class="summary-label">{{ t('contentCenter.worldbook.titleLabel') }}</span>
                      <input
                        :value="entry.name"
                        type="text"
                        class="worldbook-input compact-worldbook-input"
                        :placeholder="t('setup.localContentEntries.namePlaceholder')"
                        @input="handleEditableEntryNameInput(index, $event)"
                      />
                    </label>

                    <label class="worldbook-field compact-field">
                      <span class="summary-label">{{ t('contentCenter.worldbook.kindLabel') }}</span>
                      <select
                        :value="resolveEditableEntryKind(entry)"
                        class="worldbook-select compact-worldbook-input"
                        @change="handleEditableEntryKindChange(index, $event)"
                      >
                        <option value="general">{{ t('setup.localContentEntries.kind.general') }}</option>
                        <option value="worldbook">{{ t('setup.localContentEntries.kind.worldbook') }}</option>
                        <option value="plot_rule">{{ t('setup.localContentEntries.kind.plotRule') }}</option>
                        <option value="variable_update_rule">
                          {{ t('setup.localContentEntries.kind.variableUpdateRule') }}
                        </option>
                      </select>
                    </label>

                    <div class="worldbook-field worldbook-field-wide compact-field">
                      <span class="summary-label">{{ t('contentCenter.worldbook.routeLabel') }}</span>
                      <div
                        class="route-segment-control"
                        role="group"
                        :aria-label="t('contentCenter.worldbook.routeLabel')"
                      >
                        <button
                          type="button"
                          :class="['route-segment-btn', { active: resolveEditableEntryRoute(entry) === 'main' }]"
                          @click.stop="setEditableEntryRoute(index, 'main')"
                        >
                          {{ t('setup.localContentEntries.route.main') }}
                        </button>
                        <button
                          type="button"
                          :class="[
                            'route-segment-btn',
                            { active: resolveEditableEntryRoute(entry) === 'variable_update' },
                          ]"
                          @click.stop="setEditableEntryRoute(index, 'variable_update')"
                        >
                          {{ t('setup.localContentEntries.route.variableUpdate') }}
                        </button>
                        <button
                          type="button"
                          :class="['route-segment-btn', { active: resolveEditableEntryRoute(entry) === 'shared' }]"
                          @click.stop="setEditableEntryRoute(index, 'shared')"
                        >
                          {{ t('setup.localContentEntries.route.shared') }}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div class="preset-detail-note-card worldbook-editor-note compact-worldbook-note">
                    <i class="ti ti-edit"></i>
                    <p>{{ t('contentCenter.worldbook.editorHint') }}</p>
                  </div>

                  <label class="worldbook-field worldbook-field-body compact-field">
                    <span class="summary-label">{{ t('contentCenter.worldbook.bodyLabel') }}</span>
                    <textarea
                      :value="entry.content"
                      class="worldbook-textarea compact-worldbook-textarea"
                      rows="8"
                      :placeholder="t('setup.localContentEntries.contentPlaceholder')"
                      @input="handleEditableEntryContentInput(index, $event)"
                    />
                  </label>
                </div>
              </article>
            </div>
            <div v-else class="empty-state compact-empty">
              {{
                hasSelectedPreset
                  ? t('contentCenter.worldbook.editableEmpty')
                  : t('contentCenter.worldbook.noPresetGuidance')
              }}
            </div>
          </article>
        </div>

        <section class="summary-card worldbook-system-section">
          <div class="preset-browser-head">
            <div>
              <span class="summary-label">{{ t('contentCenter.worldbook.systemSectionTitle') }}</span>
              <h5>{{ t('contentCenter.worldbook.systemSectionSubtitle') }}</h5>
            </div>
          </div>

          <div v-if="systemWorldbookEntries.length > 0" class="worldbook-entry-list compact-worldbook-list" role="list">
            <article
              v-for="asset in systemWorldbookEntries"
              :key="asset.id"
              :class="['worldbook-entry-item', 'compact-worldbook-item', { active: isSystemAssetExpanded(asset.id) }]"
            >
              <div class="compact-worldbook-item-head">
                <button type="button" class="compact-worldbook-trigger" @click="toggleSystemAssetExpanded(asset.id)">
                  <span class="preset-entry-order compact-order system-order">SYS</span>
                  <div class="worldbook-entry-copy compact-worldbook-copy">
                    <div class="compact-worldbook-title-line">
                      <strong>{{ asset.title }}</strong>
                      <span :class="['entry-enabled-badge', 'compact-badge', asset.enabled ? 'enabled' : 'disabled']">
                        {{ asset.enabled ? t('common.enabled') : t('common.disabled') }}
                      </span>
                      <span class="tag-chip compact-tag">{{ localContentKindLabel(asset.kind) }}</span>
                      <span class="tag-chip compact-tag">{{ t('contentCenter.worldbook.sourceBuiltin') }}</span>
                      <span v-if="isSettingsManagedAsset(asset.id)" class="tag-chip compact-tag settings-managed-chip">
                        {{ t('contentCenter.worldbook.settingsManaged') }}
                      </span>
                      <span
                        v-if="isSystemAssetContentOverridden(asset.id)"
                        class="tag-chip compact-tag content-override-chip"
                      >
                        {{ t('contentCenter.worldbook.contentOverridden') }}
                      </span>
                    </div>
                    <div class="compact-worldbook-meta-line">
                      <span class="compact-worldbook-preview">{{ assetPreviewText(asset) }}</span>
                    </div>
                  </div>
                  <i
                    :class="[
                      'ti',
                      isSystemAssetExpanded(asset.id) ? 'ti-chevron-up' : 'ti-chevron-down',
                      'compact-worldbook-chevron',
                    ]"
                  ></i>
                </button>

                <div class="worldbook-editor-head-actions compact-worldbook-actions">
                  <button
                    v-if="!isSettingsManagedAsset(asset.id)"
                    class="ghost-btn compact-toggle-btn compact-system-toggle"
                    type="button"
                    @click="toggleAsset(asset.id, !asset.enabled)"
                  >
                    {{ asset.enabled ? t('common.disabled') : t('common.enabled') }}
                  </button>
                </div>
              </div>

              <div
                class="route-segment-control route-segment-control-system"
                role="group"
                :aria-label="t('contentCenter.worldbook.routeLabel')"
              >
                <button
                  type="button"
                  :disabled="isSystemAssetRouteLocked(asset.id)"
                  :class="['route-segment-btn', { active: resolveSystemAssetDisplayRoute(asset) === 'main' }]"
                  @click.stop="handleSystemAssetRouteTap(asset, 'main')"
                >
                  {{ t('setup.localContentEntries.route.main') }}
                </button>
                <button
                  type="button"
                  :disabled="isSystemAssetRouteLocked(asset.id)"
                  :class="[
                    'route-segment-btn',
                    { active: resolveSystemAssetDisplayRoute(asset) === 'variable_update' },
                  ]"
                  @click.stop="handleSystemAssetRouteTap(asset, 'variable_update')"
                >
                  {{ t('setup.localContentEntries.route.variableUpdate') }}
                </button>
                <button
                  type="button"
                  :disabled="isSystemAssetRouteLocked(asset.id)"
                  :class="['route-segment-btn', { active: resolveSystemAssetDisplayRoute(asset) === 'shared' }]"
                  @click.stop="handleSystemAssetRouteTap(asset, 'shared')"
                >
                  {{ t('setup.localContentEntries.route.shared') }}
                </button>
              </div>

              <div v-if="isSystemAssetExpanded(asset.id)" class="compact-worldbook-expand">
                <div class="compact-system-meta-line">
                  <span class="summary-label">{{ t('contentCenter.worldbook.sourceLabel') }}</span>
                  <span class="break-all">{{ asset.sourceName }}</span>
                  <span class="summary-label">
                    {{ t('contentCenter.worldbook.deliveryLabel') }}：{{ resolveSystemAssetDisplayRouteLabel(asset) }}
                  </span>
                </div>
                <div class="preset-detail-note-card worldbook-editor-note compact-worldbook-note">
                  <i class="ti ti-info-circle"></i>
                  <p v-if="isSystemAssetRouteLocked(asset.id)">
                    {{ t('contentCenter.worldbook.routeLockedHint') }}
                  </p>
                  <p v-else-if="isSettingsManagedAsset(asset.id)">
                    {{ t('contentCenter.worldbook.settingsManagedHint') }}
                  </p>
                  <p v-if="isSystemAssetContentEditable(asset.id)">
                    {{ t('contentCenter.worldbook.contentEditableHint') }}
                  </p>
                  <p v-else>
                    {{ t('contentCenter.worldbook.readOnlyHint') }}
                  </p>
                </div>
                <label class="worldbook-field worldbook-field-body compact-field">
                  <span class="summary-label">{{ t('contentCenter.worldbook.bodyLabel') }}</span>
                  <textarea
                    class="worldbook-textarea compact-worldbook-textarea"
                    :class="{ 'compact-worldbook-textarea-readonly': !isSystemAssetContentEditable(asset.id) }"
                    :value="resolveSystemAssetContent(asset.id)"
                    rows="8"
                    :readonly="!isSystemAssetContentEditable(asset.id)"
                    @input="handleSystemAssetContentInput(asset.id, $event)"
                    @blur="commitSystemAssetContent(asset.id)"
                  />
                </label>
                <div v-if="isSystemAssetContentEditable(asset.id)" class="compact-system-content-actions">
                  <span v-if="isSystemAssetContentOverridden(asset.id)" class="summary-label">
                    {{ t('contentCenter.worldbook.contentOverriddenHint') }}
                  </span>
                  <button
                    v-if="isSystemAssetContentOverridden(asset.id)"
                    class="ghost-btn compact-toggle-btn"
                    type="button"
                    @click="resetSystemAssetContent(asset.id)"
                  >
                    {{ t('contentCenter.worldbook.resetContent') }}
                  </button>
                </div>
              </div>
            </article>
          </div>
          <div v-else class="empty-state compact-empty">{{ t('contentCenter.worldbook.empty') }}</div>
        </section>
      </section>
    </div>

    <div v-show="currentTab === 'archive'" class="api-dashboard">
      <section class="panel-section settings-management-panel">
        <section class="summary-card archive-overview-card">
          <div class="archive-compact-summary">
            <div class="compact-summary-item archive-current-snapshot-item">
              <dt>{{ t('contentCenter.archive.currentSnapshotTitle') }}</dt>
              <dd>
                {{
                  t('contentCenter.archive.currentSnapshotValue', {
                    messages: currentArchiveMessageCount,
                    variables: currentArchiveVariableSectionCount,
                  })
                }}
              </dd>
            </div>
          </div>
        </section>

        <div class="status-grid archive-action-grid">
          <article class="settings-status-card archive-action-card">
            <span class="summary-label">{{ t('contentCenter.archive.saveStatus') }}</span>
            <div class="button-group-wrap">
              <button class="primary-btn" :disabled="isArchiving" @click="handleArchiveExport">
                <i :class="isArchiving ? 'ti ti-loader-2 ti-spin' : 'ti ti-download'"></i>
                {{ t('contentCenter.archive.downloadButton') }}
              </button>
              <button class="ghost-btn" :disabled="isSavingStandaloneArchive" @click="handleSaveStandaloneArchive">
                <i :class="isSavingStandaloneArchive ? 'ti ti-loader-2 ti-spin' : 'ti ti-device-floppy'"></i>
                {{ t('contentCenter.archive.saveLocalButton') }}
              </button>
            </div>
          </article>

          <article class="settings-status-card archive-action-card">
            <span class="summary-label">{{ t('contentCenter.archive.importStatus') }}</span>
            <div class="button-group-wrap">
              <button class="ghost-btn" :disabled="isImportingArchive" @click="triggerArchiveImport">
                <i :class="isImportingArchive ? 'ti ti-loader-2 ti-spin' : 'ti ti-file-import'"></i>
                {{ t('contentCenter.archive.importButton') }}
              </button>
            </div>
          </article>
        </div>

        <article class="settings-status-card archive-action-card stage-summary-card">
          <span class="summary-label">{{ t('contentCenter.archive.stageSummaryTitle') }}</span>
          <p class="asset-description">{{ t('contentCenter.archive.stageSummaryDescription') }}</p>

          <label class="worldbook-field compact-field">
            <span class="summary-label">{{ t('contentCenter.archive.stageSummaryThresholdLabel') }}</span>
            <select v-model="stageSummaryThreshold" class="worldbook-select compact-worldbook-input">
              <option v-for="option in stageSummaryThresholdOptions" :key="option" :value="option">
                {{ t('contentCenter.archive.stageSummaryThresholdUnit', { count: option }) }}
              </option>
            </select>
          </label>

          <p class="asset-meta">
            {{
              t('contentCenter.archive.stageSummaryPendingValue', {
                pending: stageSummaryProgress.pendingCount,
                archived: stageSummaryProgress.archivedCount,
              })
            }}
          </p>

          <div class="button-group-wrap">
            <button class="primary-btn" :disabled="isArchivingStageSummary" @click="handleArchiveStageSummary">
              <i :class="isArchivingStageSummary ? 'ti ti-loader-2 ti-spin' : 'ti ti-archive'"></i>
              {{ t('contentCenter.archive.stageSummaryArchiveButton') }}
            </button>
          </div>

          <label class="worldbook-field worldbook-field-body compact-field">
            <span class="summary-label">{{ t('contentCenter.archive.stageSummaryCurrentTitle') }}</span>
            <textarea
              class="worldbook-textarea compact-worldbook-textarea compact-worldbook-textarea-readonly"
              :value="stageSummaryProgress.stageSummary || t('contentCenter.archive.stageSummaryEmpty')"
              rows="6"
              readonly
            />
          </label>
        </article>

        <input
          ref="archiveInputRef"
          class="file-input-hidden"
          type="file"
          accept=".json,application/json"
          @change="handleArchiveFileChange"
        />

        <div v-if="standaloneArchives.length > 0" class="asset-grid archive-grid">
          <article v-for="archive in standaloneArchives" :key="archive.id" class="asset-card archive-card">
            <div class="asset-card-head">
              <div class="asset-title-wrap">
                <span class="asset-title">{{ archive.presetName }}</span>
                <span v-if="archive.kind === 'auto'" class="tag-chip auto-archive-chip">{{
                  t('contentCenter.archive.autoArchiveBadge')
                }}</span>
                <span class="tag-chip">{{
                  t('contentCenter.archive.messagesCount', { count: archive.messageCount })
                }}</span>
              </div>
              <span class="source-badge builtin"
                >{{
                  archive.kind === 'auto'
                    ? t('contentCenter.archive.autoArchiveUpdatedAt')
                    : t('contentCenter.archive.createdAt')
                }}：{{ archive.createdAt }}</span
              >
            </div>
            <p class="asset-description">{{ archive.summary }}</p>
            <div class="archive-meta-grid">
              <span class="asset-meta archive-id"
                >{{ t('contentCenter.archive.archiveIdLabel') }}：{{ archive.id }}</span
              >
            </div>
            <div class="button-group-wrap">
              <button
                class="primary-btn"
                :disabled="isRestoringArchiveId === archive.id"
                @click="handleRestoreStandaloneArchive(archive.id)"
              >
                <i :class="isRestoringArchiveId === archive.id ? 'ti ti-loader-2 ti-spin' : 'ti ti-rotate'"></i>
                {{ t('contentCenter.archive.restoreButton') }}
              </button>
              <button class="ghost-btn" @click="handleDownloadStandaloneArchive(archive.id)">
                <i class="ti ti-file-download"></i>
                {{ t('contentCenter.archive.exportSavedButton') }}
              </button>
              <button class="ghost-btn danger-btn" @click="handleDeleteStandaloneArchive(archive.id)">
                <i class="ti ti-trash"></i>
                {{ t('contentCenter.archive.deleteButton') }}
              </button>
            </div>
          </article>
        </div>
        <div v-else class="empty-state">{{ t('contentCenter.archive.emptyStandalone') }}</div>

        <div
          v-if="archiveStatusMessage"
          :class="[
            'summary-card',
            'archive-status-card',
            archiveStatusTone === 'error' ? 'archive-status-card--error' : 'archive-status-card--info',
          ]"
        >
          <span class="summary-label">{{ t('contentCenter.archive.statusTitle') }}</span>
          <p>{{ archiveStatusMessage }}</p>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { klona } from 'klona';
import type { LocalContentEntryConfig } from '../../presets/types';
import { useAssistantApiEditor } from '../../composables/useAssistantApiEditor';
import { useI18n } from '../../i18n';
import { notify } from '../../utils/notify';
import {
  applyOnlineModeToStandaloneLocalContent,
  applyWorldDifficultyToStandaloneLocalContent,
  buildWorldDifficultyStandaloneLocalContent,
  getStandaloneBuiltinAssetDefaultContent,
  getStandaloneLocalContentManifest,
  isEditableStandaloneBuiltinAssetContent,
  isLockedRouteStandaloneLocalContentAsset,
  isSettingsManagedStandaloneLocalContentAsset,
  type StandaloneLocalContentKind,
  type StandaloneLocalContentRoute,
} from '../../utils/standaloneLocalContent';
import {
  useSettingsStore,
  normalizeFirstTokenTimeoutSeconds,
  FIRST_TOKEN_TIMEOUT_MIN_SECONDS,
  FIRST_TOKEN_TIMEOUT_MAX_SECONDS,
  normalizeBodyRequestCount,
  BODY_REQUEST_COUNT_MIN,
  BODY_REQUEST_COUNT_MAX,
  normalizeRenderWindow,
  RENDER_WINDOW_MIN,
  RENDER_WINDOW_MAX,
  type SurvivalMode,
  type Theme,
  type WorldDifficulty,
} from '../../stores/settings';
import { useStatDataStore } from '../../stores/statData';
import { useStatDataActions } from '../../stores/statDataActions';
import { useSetupStore } from '../../stores/setup';
import DeclarationModal from './DeclarationModal.vue';
import ImageGenerationSettingsCard from './ImageGenerationSettingsCard.vue';
import { useStandaloneArchiveManager } from '../../composables/useStandaloneArchiveManager';
import { parseStandaloneTavernWorldbookDocument } from '../../utils/standaloneWorldbookImport';
import { STAGE_SUMMARY_THRESHOLD_OPTIONS } from '../../utils/stageSummaryThreshold';

const currentTab = ref<'ui' | 'features' | 'textToImage' | 'api' | 'worldbook' | 'archive'>('ui');
const showDeclaration = ref(false);
const { t } = useI18n();

// 世界书 tab 的显示开关。
// 首页（开局向导那一层）点「游戏设置」弹出来的面板要把世界书 tab 藏掉 ——
// 世界书跟着存档走，开局阶段还没有存档，露出来只会让人误以为它能跨局共用。
// 进游戏后从左侧栏 / 底部导航弹出的面板不传这个开关，世界书 tab 照常显示，
// 上一轮加的「导入酒馆世界书」按钮也在那一侧。
// ⚠️ 必须是「整包赋值」：写成 `const hideWorldbookTab = withDefaults(...).hideWorldbookTab`
// 编译器不展开那种写法，withDefaults 会原样进产物并直接抛错，整个面板白屏。
const props = withDefaults(
  defineProps<{
    hideWorldbookTab?: boolean;
  }>(),
  {
    hideWorldbookTab: false,
  },
);

const settingsStore = useSettingsStore();
const setupStore = useSetupStore();
const { persistApiPool } = settingsStore;
const {
  locale,
  theme,
  fontFamily,
  fontSize,
  contentFontSize,
  lineHeight,
  autoScroll,
  featureSoundEnabled,
  actionOptionBehavior,
  onlineModeEnabled,
  apiPool,
  mainApiIds,
  assistantApiIds,
  lotteryApiIds,
  mapApiIds,
  reviewApiIds,
  reviseApiIds,
  apiAutoRetry,
  apiFirstTokenTimeout,
  apiFirstTokenTimeoutSeconds,
  apiCorsRelay,
  backgroundImage,
  worldDifficulty,
  standaloneLocalContent,
  snapshotTrim,
  stageSummaryThreshold,
  bodyRequestCount,
  renderWindow,
} = storeToRefs(settingsStore);
const { selectedPreset } = storeToRefs(setupStore);

/** 秒数输入框失焦/回车时才夹到合法区间，避免玩家删空重打时被中途改写 */
function commitFirstTokenTimeoutSeconds() {
  apiFirstTokenTimeoutSeconds.value = normalizeFirstTokenTimeoutSeconds(apiFirstTokenTimeoutSeconds.value);
}

/** 同理：正文请求次数的输入框失焦/回车时才夹到 1~上限之间 */
function commitBodyRequestCount() {
  bodyRequestCount.value = normalizeBodyRequestCount(bodyRequestCount.value);
}

/** 同理：渲染层数的输入框失焦/回车时才夹到合法区间（0 = 不限制，也合法） */
function commitRenderWindow() {
  renderWindow.value = normalizeRenderWindow(renderWindow.value);
}

// 顶部列表编辑的是唯一的 API 池；主 API / 辅助 API 只是从池里勾选
const {
  addApi,
  duplicateApi,
  removeApi,
  moveUp,
  moveDown,
  toggleCollapse,
  handleSourceChange,
  fetchAvailableModels,
  markApiSaved,
} = useAssistantApiEditor(apiPool);

const statDataStore = useStatDataStore();
const statDataActions = useStatDataActions();
const { data } = storeToRefs(statDataStore);

const {
  isArchiving,
  isSavingStandaloneArchive,
  isImportingArchive,
  isRestoringArchiveId,
  archiveStatusMessage,
  archiveStatusTone,
  archiveInputRef,
  standaloneArchives,
  currentArchiveMessageCount,
  currentArchiveVariableSectionCount,
  isArchivingStageSummary,
  stageSummaryProgress,
  refreshStandaloneArchiveList,
  handleArchiveExport,
  handleArchiveStageSummary,
  handleSaveStandaloneArchive,
  triggerArchiveImport,
  handleArchiveFileChange,
  handleRestoreStandaloneArchive,
  handleDownloadStandaloneArchive,
  handleDeleteStandaloneArchive,
} = useStandaloneArchiveManager();

const stageSummaryThresholdOptions = STAGE_SUMMARY_THRESHOLD_OPTIONS;

// 设置面板被 KeepAlive 缓存着，切回「存档管理」时得重新读一次本地存档与待归档条数，
// 否则会拿开局时算出来的旧数字。
watch(currentTab, tab => {
  if (tab === 'archive') {
    refreshStandaloneArchiveList();
  }
});
const expandedSystemAssetId = ref<string | null>(null);
const selectedEditableEntryIndex = ref(0);
const editableEntryKeyMap = new WeakMap<LocalContentEntryConfig, string>();
let editableEntryKeySeed = 0;
const tavernWorldbookImportInputRef = ref<HTMLInputElement | null>(null);
const tavernWorldbookImportStatus = ref('');

const survivalModeFromStatData = computed<SurvivalMode>(() => {
  const mode = data.value.设置?.生存系统模式;
  return mode ?? '关闭';
});

const worldbookEntries = computed(() =>
  getStandaloneLocalContentManifest(standaloneLocalContent.value.builtinAssetContentOverrides).map(asset => {
    const routeOverride = standaloneLocalContent.value.builtinAssetRouteOverrides[asset.id];
    const route = routeOverride ?? asset.route;
    const enabled =
      asset.id === 'main-api-prompt'
        ? true
        : (standaloneLocalContent.value.enabledAssets[asset.id] ?? asset.defaultEnabled);
    return {
      ...asset,
      route,
      enabled,
      sourceKind: 'builtin' as const,
    };
  }),
);

/**
 * 是否选中了预设。
 * 只影响提示文案：有预设时条目跟着预设走，没预设时存进下面的自定义容器。
 * 两种情况都能编辑，所以按钮不再受它控制。
 */
const hasSelectedPreset = computed(() => Boolean(selectedPreset.value));
const editableWorldbookEntries = computed<LocalContentEntryConfig[]>(() => {
  if (selectedPreset.value) {
    const entries = selectedPreset.value.localContentEntries;
    return Array.isArray(entries) ? entries : [];
  }

  // 没预设时用手填条目：存在会话里，跟着存档走
  return setupStore.customWorldbookEntries;
});
const systemWorldbookEntries = computed(() => worldbookEntries.value.filter(asset => asset.sourceKind === 'builtin'));
const editableEntryKeys = computed(() =>
  editableWorldbookEntries.value.map(entry => {
    const cachedKey = editableEntryKeyMap.get(entry);
    if (cachedKey) {
      return cachedKey;
    }

    const nextKey = `settings-editable-worldbook-${editableEntryKeySeed}`;
    editableEntryKeySeed += 1;
    editableEntryKeyMap.set(entry, nextKey);
    return nextKey;
  }),
);

// 背景图片相关状态
const imageUrlInput = ref('');

// 字体大小标签映射
const fontSizeLabels = computed<Record<number, string>>(() => ({
  1: t('settings.fontSize.1'),
  2: t('settings.fontSize.2'),
  3: t('settings.fontSize.3'),
  4: t('settings.fontSize.4'),
  5: t('settings.fontSize.5'),
}));

// 行距标签映射
const lineHeightLabels = computed<Record<number, string>>(() => ({
  1: t('settings.lineHeightValue.1'),
  2: t('settings.lineHeightValue.2'),
  3: t('settings.lineHeightValue.3'),
  4: t('settings.lineHeightValue.4'),
  5: t('settings.lineHeightValue.5'),
}));

const saveResult = ref<{ success: boolean; message: string } | null>(null);
const isLoadingById = ref<Record<string, boolean>>({});

const WORLD_DIFFICULTIES: WorldDifficulty[] = ['最简单', '简单', '普通', '困难', '地狱'];

const worldDifficultyLabelMap = computed<Record<WorldDifficulty, string>>(() => ({
  最简单: t('settings.difficulty.easiest'),
  简单: t('settings.difficulty.easy'),
  普通: t('settings.difficulty.normal'),
  困难: t('settings.difficulty.hard'),
  地狱: t('settings.difficulty.hell'),
}));

const backgroundSizeLabelMap = computed<Record<'cover' | 'contain' | 'auto', string>>(() => ({
  cover: t('settings.backgroundSize.cover'),
  contain: t('settings.backgroundSize.contain'),
  auto: t('settings.backgroundSize.auto'),
}));

const backgroundPositionLabelMap = computed<Record<'top' | 'center' | 'bottom', string>>(() => ({
  top: t('settings.backgroundPosition.top'),
  center: t('settings.backgroundPosition.center'),
  bottom: t('settings.backgroundPosition.bottom'),
}));

function localizedToggleStatus(enabled: boolean) {
  return t(enabled ? 'common.enabled' : 'common.disabled');
}

function localizedSurvivalMode(mode: SurvivalMode) {
  if (mode === '关闭') return t('settings.survival.off');
  if (mode === '基础模式') return t('settings.survival.basic');
  return t('settings.survival.full');
}

function localizedDifficulty(difficulty: WorldDifficulty) {
  return worldDifficultyLabelMap.value[difficulty];
}

function localContentRouteLabel(route: StandaloneLocalContentRoute) {
  if (route === 'main') return t('settings.localContentRoute.main');
  if (route === 'variable_update') return t('settings.localContentRoute.variableUpdate');
  return t('settings.localContentRoute.shared');
}

function localContentKindLabel(kind: StandaloneLocalContentKind) {
  if (kind === 'worldbook') return t('contentCenter.worldbook.kind.worldbook');
  if (kind === 'plot_rule') return t('contentCenter.worldbook.kind.plotRule');
  if (kind === 'variable_update_rule') return t('contentCenter.worldbook.kind.variableUpdateRule');
  return t('contentCenter.worldbook.kind.general');
}

function assetPreviewText(asset: { description?: string | null }) {
  const preview = (asset.description ?? '').replace(/\s+/g, ' ').trim();
  return preview || t('contentCenter.worldbook.noBodyPreview');
}

function resolveSystemAssetDisplayRoute(asset: { id: string; route: StandaloneLocalContentRoute }) {
  return standaloneLocalContent.value.builtinAssetRouteOverrides[asset.id] ?? asset.route;
}

function resolveSystemAssetDisplayRouteLabel(asset: { id: string; route: StandaloneLocalContentRoute }) {
  return localContentRouteLabel(resolveSystemAssetDisplayRoute(asset));
}

function isSystemAssetRouteLocked(assetId: string) {
  return isLockedRouteStandaloneLocalContentAsset(assetId);
}

function isSystemAssetExpanded(assetId: string) {
  return expandedSystemAssetId.value === assetId;
}

function toggleSystemAssetExpanded(assetId: string) {
  // 收起前先把没落盘的正文写进去，别让切换把刚打的字丢掉
  if (expandedSystemAssetId.value !== assetId) {
    flushPendingSystemAssetContent();
  }
  expandedSystemAssetId.value = expandedSystemAssetId.value === assetId ? null : assetId;
}

function expandSystemAsset(assetId: string) {
  if (expandedSystemAssetId.value !== assetId) {
    flushPendingSystemAssetContent();
  }
  expandedSystemAssetId.value = assetId;
}

function handleSystemAssetRouteTap(
  asset: { id: string; title: string; route: StandaloneLocalContentRoute },
  segment: StandaloneLocalContentRoute,
) {
  if (isSystemAssetRouteLocked(asset.id)) {
    expandSystemAsset(asset.id);
    return;
  }

  const activeRoute = resolveSystemAssetDisplayRoute(asset);
  expandSystemAsset(asset.id);
  if (segment === activeRoute) {
    return;
  }

  standaloneLocalContent.value = {
    ...standaloneLocalContent.value,
    builtinAssetRouteOverrides: {
      ...standaloneLocalContent.value.builtinAssetRouteOverrides,
      [asset.id]: segment,
    },
  };
}

/** 系统条目正文的编辑草稿：停手 600ms 才落盘，免得每敲一个字都整包写一遍 localStorage */
const systemAssetDraft = ref<string | null>(null);
const systemAssetDraftId = ref<string | null>(null);
let systemAssetCommitTimer: ReturnType<typeof setTimeout> | null = null;

function resolveSystemAssetContent(assetId: string): string {
  // 正在改这一条就回草稿：`:value` 绑的是落盘值，中途任何重渲染都会把正在输入的字顶回去
  if (systemAssetDraftId.value === assetId && systemAssetDraft.value !== null) {
    return systemAssetDraft.value;
  }

  const asset = worldbookEntries.value.find(entry => entry.id === assetId);
  if (!asset) {
    return '';
  }

  if (asset.id === 'plot-world-difficulty') {
    return buildWorldDifficultyStandaloneLocalContent(settingsStore.worldDifficulty);
  }

  // 原文不 trim：这里是可编辑的输入框，抹掉首尾空白会让光标乱跳
  return asset.rawContent;
}

/** 系统条目正文能不能改（世界难度是按难度现算的，没有可改原文） */
function isSystemAssetContentEditable(assetId: string): boolean {
  return isEditableStandaloneBuiltinAssetContent(assetId);
}

function isSystemAssetContentOverridden(assetId: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    standaloneLocalContent.value.builtinAssetContentOverrides,
    assetId,
  );
}

function handleSystemAssetContentInput(assetId: string, event: Event) {
  if (!isSystemAssetContentEditable(assetId)) {
    return;
  }

  const target = event.target as HTMLTextAreaElement | null;
  if (!target) {
    return;
  }

  // 清空也照存：留空 = 这条不发送，靠「恢复默认」还原，避免输入过程中回退成默认值
  systemAssetDraftId.value = assetId;
  systemAssetDraft.value = target.value;

  if (systemAssetCommitTimer !== null) {
    clearTimeout(systemAssetCommitTimer);
  }
  systemAssetCommitTimer = setTimeout(() => {
    systemAssetCommitTimer = null;
    commitSystemAssetContent(assetId);
  }, 600);
}

/** 把草稿写进设置（停手 600ms、失焦、切走、关面板时调用） */
function commitSystemAssetContent(assetId: string) {
  if (systemAssetCommitTimer !== null) {
    clearTimeout(systemAssetCommitTimer);
    systemAssetCommitTimer = null;
  }

  if (systemAssetDraftId.value !== assetId || systemAssetDraft.value === null) {
    return;
  }

  const value = systemAssetDraft.value;
  systemAssetDraftId.value = null;
  systemAssetDraft.value = null;

  const storedOverrides = standaloneLocalContent.value.builtinAssetContentOverrides;
  const hasStoredOverride = Object.prototype.hasOwnProperty.call(storedOverrides, assetId);

  // 改回原样就当没改过：留着一条和内置原文一样的副本会让这条不再跟内置更新
  const nextOverrides = { ...storedOverrides };
  if (value === getStandaloneBuiltinAssetDefaultContent(assetId)) {
    if (!hasStoredOverride) {
      return;
    }
    delete nextOverrides[assetId];
  } else {
    if (hasStoredOverride && storedOverrides[assetId] === value) {
      return;
    }
    nextOverrides[assetId] = value;
  }

  standaloneLocalContent.value = {
    ...standaloneLocalContent.value,
    builtinAssetContentOverrides: nextOverrides,
  };
}

function flushPendingSystemAssetContent() {
  const pendingId = systemAssetDraftId.value;
  if (pendingId) {
    commitSystemAssetContent(pendingId);
  }
}

function resetSystemAssetContent(assetId: string) {
  if (systemAssetCommitTimer !== null) {
    clearTimeout(systemAssetCommitTimer);
    systemAssetCommitTimer = null;
  }
  systemAssetDraftId.value = null;
  systemAssetDraft.value = null;

  const nextOverrides = { ...standaloneLocalContent.value.builtinAssetContentOverrides };
  delete nextOverrides[assetId];
  standaloneLocalContent.value = {
    ...standaloneLocalContent.value,
    builtinAssetContentOverrides: nextOverrides,
  };
}

function ensureEditableEntries(): LocalContentEntryConfig[] | null {
  if (selectedPreset.value) {
    if (!Array.isArray(selectedPreset.value.localContentEntries)) {
      selectedPreset.value.localContentEntries = [];
    }

    return selectedPreset.value.localContentEntries;
  }

  // 没选预设（比如 AI 生成开局）：条目存进会话，跟着存档走，照样会进正文/变量更新
  return setupStore.customWorldbookEntries;
}

function editableEntryTitle(entry: LocalContentEntryConfig) {
  const title = entry.name.trim();
  return title || t('common.unnamed');
}

function editableEntryPreview(entry: LocalContentEntryConfig) {
  const preview = entry.content.replace(/\s+/g, ' ').trim();
  return preview || t('contentCenter.worldbook.noBodyPreview');
}

function resolveEditableEntryKind(entry: LocalContentEntryConfig): StandaloneLocalContentKind {
  return entry.kind ?? 'general';
}

function resolveEditableEntryRoute(entry: LocalContentEntryConfig): StandaloneLocalContentRoute {
  return entry.route ?? 'shared';
}

function isEditableEntryExpanded(index: number) {
  return selectedEditableEntryIndex.value === index;
}

function toggleEditableEntryPanel(index: number) {
  if (selectedEditableEntryIndex.value === index) {
    return;
  }

  selectedEditableEntryIndex.value = index;
}

function setEditableEntryRoute(index: number, route: StandaloneLocalContentRoute) {
  const entries = ensureEditableEntries();
  const entry = entries?.[index];
  if (!entry) {
    return;
  }

  entry.route = route;
}

function handleEditableEntryNameInput(index: number, event: Event) {
  const entries = ensureEditableEntries();
  const entry = entries?.[index];
  if (!entry) {
    return;
  }

  entry.name = (event.target as HTMLInputElement).value;
}

function handleEditableEntryContentInput(index: number, event: Event) {
  const entries = ensureEditableEntries();
  const entry = entries?.[index];
  if (!entry) {
    return;
  }

  entry.content = (event.target as HTMLTextAreaElement).value;
}

function handleEditableEntryKindChange(index: number, event: Event) {
  const entries = ensureEditableEntries();
  const entry = entries?.[index];
  if (!entry) {
    return;
  }

  entry.kind = (event.target as HTMLSelectElement).value as StandaloneLocalContentKind;
}

function toggleEditableEntry(index: number, nextEnabled: boolean) {
  const entries = ensureEditableEntries();
  const entry = entries?.[index];
  if (!entry) {
    return;
  }

  entry.enabled = nextEnabled;
}

function addEditableEntry() {
  const entries = ensureEditableEntries();
  if (!entries) {
    return;
  }

  entries.push({
    name: '',
    content: '',
    kind: 'general',
    route: 'shared',
    enabled: true,
  });
  selectedEditableEntryIndex.value = entries.length - 1;
}

function triggerTavernWorldbookImport() {
  tavernWorldbookImportInputRef.value?.click();
}

async function handleTavernWorldbookFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) {
    return;
  }

  try {
    const rawText = await file.text();
    const result = parseStandaloneTavernWorldbookDocument(rawText);
    if (result.entries.length === 0) {
      tavernWorldbookImportStatus.value = t('contentCenter.worldbook.importTavernNoEntries');
      return;
    }

    const entries = ensureEditableEntries();
    if (!entries) {
      tavernWorldbookImportStatus.value = t('contentCenter.worldbook.importTavernNoEntries');
      return;
    }

    entries.push(...result.entries);
    tavernWorldbookImportStatus.value = t('contentCenter.worldbook.importTavernSuccess', {
      count: result.entries.length,
    });
    if (result.disabledCount > 0) {
      tavernWorldbookImportStatus.value += t('contentCenter.worldbook.importTavernSkipped', {
        skipped: result.disabledCount,
      });
    }
  } catch (error) {
    tavernWorldbookImportStatus.value = t('contentCenter.worldbook.importTavernFailed', {
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    input.value = '';
  }
}

function deleteEditableEntry(index: number) {
  const entries = ensureEditableEntries();
  if (!entries || !entries[index]) {
    return;
  }

  entries.splice(index, 1);
  if (entries.length === 0) {
    selectedEditableEntryIndex.value = 0;
    return;
  }

  selectedEditableEntryIndex.value = Math.min(index, entries.length - 1);
}

function moveEditableEntryUp(index: number) {
  const entries = ensureEditableEntries();
  if (!entries || index <= 0 || index >= entries.length) {
    return;
  }

  const [entry] = entries.splice(index, 1);
  entries.splice(index - 1, 0, entry);
  selectedEditableEntryIndex.value = index - 1;
}

function moveEditableEntryDown(index: number) {
  const entries = ensureEditableEntries();
  if (!entries || index < 0 || index >= entries.length - 1) {
    return;
  }

  const [entry] = entries.splice(index, 1);
  entries.splice(index + 1, 0, entry);
  selectedEditableEntryIndex.value = index + 1;
}

function isSettingsManagedAsset(assetId: string) {
  return isSettingsManagedStandaloneLocalContentAsset(assetId);
}

function toggleAsset(assetId: string, nextEnabled: boolean) {
  if (isSettingsManagedAsset(assetId)) {
    return;
  }

  standaloneLocalContent.value.enabledAssets[assetId] = nextEnabled;
}

function syncOnlineModeLocalContent(enabled: boolean) {
  standaloneLocalContent.value = {
    ...standaloneLocalContent.value,
    enabledAssets: applyOnlineModeToStandaloneLocalContent(standaloneLocalContent.value.enabledAssets, enabled),
  };
}

function syncWorldDifficultyLocalContent() {
  standaloneLocalContent.value = {
    ...standaloneLocalContent.value,
    enabledAssets: applyWorldDifficultyToStandaloneLocalContent(standaloneLocalContent.value.enabledAssets),
  };
}

function handleThemeChange(mode: Theme) {
  theme.value = mode;
}

// 处理生存系统模式切换
async function handleSurvivalModeChange(mode: SurvivalMode) {
  try {
    await statDataActions.updateStatDataAtPath('settings.survival-mode', '设置.生存系统模式', mode);
    notify.success(t('settings.survivalSwitched', { mode: localizedSurvivalMode(mode) }));
  } catch (e) {
    console.warn('[Settings] 同步生存系统模式到本地状态失败:', e);
  }
}

function handleWorldDifficultyChange(difficulty: WorldDifficulty) {
  worldDifficulty.value = difficulty;
  syncWorldDifficultyLocalContent();
  notify.success(t('settings.worldDifficultySet', { difficulty: localizedDifficulty(difficulty) }));
}

async function syncOnlineModeFromWorldbook() {
  syncOnlineModeLocalContent(onlineModeEnabled.value);
}

async function handleOnlineModeToggle(enabled: boolean) {
  onlineModeEnabled.value = enabled;
  syncOnlineModeLocalContent(enabled);
  notify.success(t('settings.onlineModeLocalRulesToggled', { status: localizedToggleStatus(enabled) }));
}

onMounted(() => {
  void syncOnlineModeFromWorldbook();
  syncWorldDifficultyLocalContent();
});

// 面板被卸载时把没落盘的正文写进去，别让最后几个字留在草稿里
onBeforeUnmount(() => {
  flushPendingSystemAssetContent();
});

watch(
  () => selectedPreset.value?.id ?? '',
  () => {
    selectedEditableEntryIndex.value = 0;
  },
);

watch(
  () => editableWorldbookEntries.value.length,
  length => {
    if (length === 0) {
      selectedEditableEntryIndex.value = 0;
      return;
    }

    if (selectedEditableEntryIndex.value > length - 1) {
      selectedEditableEntryIndex.value = length - 1;
    }
  },
);

function handleAddApi() {
  addApi();
}

function moveApiUp(index: number) {
  const previousPool = klona(apiPool.value);
  const moved = moveUp(index);
  if (!moved) {
    return;
  }

  const persisted = persistApiPool();
  if (!persisted) {
    apiPool.value = previousPool;
    const message = t('settings.apiSaveStorageFailed');
    saveResult.value = { success: false, message };
    notify.error(message);
    return;
  }

  saveResult.value = null;
}

function moveApiDown(index: number) {
  const previousPool = klona(apiPool.value);
  const moved = moveDown(index);
  if (!moved) {
    return;
  }

  const persisted = persistApiPool();
  if (!persisted) {
    apiPool.value = previousPool;
    const message = t('settings.apiSaveStorageFailed');
    saveResult.value = { success: false, message };
    notify.error(message);
    return;
  }

  saveResult.value = null;
}

/** 复制一条 API 配置，紧跟原条目后面；跟排序一样立即落盘，失败回滚 */
function duplicateApiAndPersist(index: number) {
  const previousPool = klona(apiPool.value);
  const duplicated = duplicateApi(index);
  if (!duplicated) {
    return;
  }

  const persisted = persistApiPool();
  if (!persisted) {
    apiPool.value = previousPool;
    const message = t('settings.apiSaveStorageFailed');
    saveResult.value = { success: false, message };
    notify.error(message);
    return;
  }

  saveResult.value = null;
}

/** 池里某条 API 被删掉时，顺手把五处勾选里的它摘掉 */
function removeApiAndDetach(index: number) {
  const removedId = apiPool.value[index]?.id;
  removeApi(index);

  if (!removedId) {
    return;
  }

  mainApiIds.value = mainApiIds.value.filter(id => id !== removedId);
  assistantApiIds.value = assistantApiIds.value.filter(id => id !== removedId);
  lotteryApiIds.value = lotteryApiIds.value.filter(id => id !== removedId);
  mapApiIds.value = mapApiIds.value.filter(id => id !== removedId);
  reviewApiIds.value = reviewApiIds.value.filter(id => id !== removedId);
  reviseApiIds.value = reviseApiIds.value.filter(id => id !== removedId);
}

function toggleMainApiSelection(id: string) {
  mainApiIds.value = mainApiIds.value.includes(id)
    ? mainApiIds.value.filter(item => item !== id)
    : [...mainApiIds.value, id];
}

function toggleAssistantApiSelection(id: string) {
  assistantApiIds.value = assistantApiIds.value.includes(id)
    ? assistantApiIds.value.filter(item => item !== id)
    : [...assistantApiIds.value, id];
}

function toggleLotteryApiSelection(id: string) {
  lotteryApiIds.value = lotteryApiIds.value.includes(id)
    ? lotteryApiIds.value.filter(item => item !== id)
    : [...lotteryApiIds.value, id];
}

function toggleMapApiSelection(id: string) {
  mapApiIds.value = mapApiIds.value.includes(id)
    ? mapApiIds.value.filter(item => item !== id)
    : [...mapApiIds.value, id];
}

function toggleReviewApiSelection(id: string) {
  reviewApiIds.value = reviewApiIds.value.includes(id)
    ? reviewApiIds.value.filter(item => item !== id)
    : [...reviewApiIds.value, id];
}

function toggleReviseApiSelection(id: string) {
  reviseApiIds.value = reviseApiIds.value.includes(id)
    ? reviseApiIds.value.filter(item => item !== id)
    : [...reviseApiIds.value, id];
}

/** 勾选上的按重试顺序排最前，未勾选的按池内顺序跟在后面 —— 这样行号与「第 N 位」才对得上 */
function orderApisBySelection<T extends { id: string }>(pool: T[], ids: string[]): T[] {
  const picked = ids.map(id => pool.find(api => api.id === id)).filter((api): api is T => Boolean(api));
  const rest = pool.filter(api => !ids.includes(api.id));
  return [...picked, ...rest];
}

const mainApiOrderedPool = computed(() => orderApisBySelection(apiPool.value, mainApiIds.value));
const assistantApiOrderedPool = computed(() => orderApisBySelection(apiPool.value, assistantApiIds.value));
const lotteryApiOrderedPool = computed(() => orderApisBySelection(apiPool.value, lotteryApiIds.value));
const mapApiOrderedPool = computed(() => orderApisBySelection(apiPool.value, mapApiIds.value));
const reviewApiOrderedPool = computed(() => orderApisBySelection(apiPool.value, reviewApiIds.value));
const reviseApiOrderedPool = computed(() => orderApisBySelection(apiPool.value, reviseApiIds.value));

/** 主 API / 辅助 API 都按顺序尝试，所以要能调先后 */
function moveSelectedId(ids: string[], index: number, offset: number): string[] | null {
  const target = index + offset;
  if (index < 0 || index >= ids.length || target < 0 || target >= ids.length) {
    return null;
  }

  const next = [...ids];
  const current = next[index]!;
  next[index] = next[target]!;
  next[target] = current;
  return next;
}

function moveMainApiSelection(index: number, offset: number) {
  const next = moveSelectedId(mainApiIds.value, index, offset);
  if (next) {
    mainApiIds.value = next;
  }
}

function moveAssistantApiSelection(index: number, offset: number) {
  const next = moveSelectedId(assistantApiIds.value, index, offset);
  if (next) {
    assistantApiIds.value = next;
  }
}

function moveLotteryApiSelection(index: number, offset: number) {
  const next = moveSelectedId(lotteryApiIds.value, index, offset);
  if (next) {
    lotteryApiIds.value = next;
  }
}

function moveMapApiSelection(index: number, offset: number) {
  const next = moveSelectedId(mapApiIds.value, index, offset);
  if (next) {
    mapApiIds.value = next;
  }
}

function moveReviewApiSelection(index: number, offset: number) {
  const next = moveSelectedId(reviewApiIds.value, index, offset);
  if (next) {
    reviewApiIds.value = next;
  }
}

function moveReviseApiSelection(index: number, offset: number) {
  const next = moveSelectedId(reviseApiIds.value, index, offset);
  if (next) {
    reviseApiIds.value = next;
  }
}

/** 池里每条 API 的显示名：优先模型名，其次序号 */
function apiPoolLabel(api: { id: string; model: string }, index: number) {
  return api.model || t('settings.apiCardTitle', { index: index + 1 });
}

function handleCardSourceChange(index: number) {
  handleSourceChange(index);
}

async function fetchModels(index: number, id: string) {
  isLoadingById.value[id] = true;

  try {
    const result = await fetchAvailableModels(index);

    if (result.success) {
      saveResult.value = { success: true, message: result.message };
      notify.success(result.message);
    } else {
      saveResult.value = { success: false, message: result.message };
      notify.error(result.message);
    }
  } catch (error) {
    const message = t('assistantApi.fetch.failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    saveResult.value = { success: false, message };
    notify.error(message);
  } finally {
    isLoadingById.value[id] = false;
  }
}

function saveApiCard(index: number) {
  const previousPool = klona(apiPool.value);
  const result = markApiSaved(index);
  if (!result.valid) {
    saveResult.value = { success: false, message: result.message };
    notify.warning(result.message);
    return;
  }

  const persisted = persistApiPool();
  if (!persisted) {
    apiPool.value = previousPool;
    const message = t('settings.apiSaveStorageFailed');
    saveResult.value = { success: false, message };
    notify.error(message);
    return;
  }

  const message = t('settings.assistantApiSaved');
  saveResult.value = { success: true, message };
  notify.success(message);
}

// 背景图片处理函数
function handleUrlInput() {
  const url = imageUrlInput.value.trim();

  if (!url) {
    backgroundImage.value.imageUrl = '';
    notify.info(t('settings.imageCleared'));
    return;
  }

  // 验证 URL 格式
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    notify.error(t('settings.imageInvalidUrl'));
    return;
  }

  // 验证是否为图片URL（简单检查后缀）
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.svg'];
  const hasImageExt = imageExtensions.some(ext => url.toLowerCase().includes(ext));

  if (!hasImageExt && !url.includes('?')) {
    notify.warning(t('settings.imageMaybeNotImage'));
  }

  // 尝试加载图片验证
  const testImg = new Image();
  testImg.onload = () => {
    backgroundImage.value.imageUrl = url;
    notify.success(t('settings.imageSet'));
  };
  testImg.onerror = () => {
    notify.error(t('settings.imageLoadFailed'));
  };
  testImg.src = url;
}

async function handleImageUpload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) return;

  const supportedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

  if (!supportedTypes.includes(file.type)) {
    notify.error(t('settings.imageUnsupportedType'));
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    notify.error(t('settings.imageTooLarge'));
    return;
  }

  const reader = new FileReader();
  reader.onload = e => {
    const result = e.target?.result as string;
    backgroundImage.value.imageUrl = result;
    notify.success(t('settings.imageUploaded'));
    input.value = '';
  };
  reader.onerror = () => {
    notify.error(t('settings.imageReadFailed'));
  };
  reader.readAsDataURL(file);
}

function removeBackgroundImage() {
  backgroundImage.value.imageUrl = '';
  imageUrlInput.value = '';
  notify.info(t('settings.imageRemoved'));
}
</script>

<style scoped>
/* ===== 面板容器 ===== */
.settings-panel {
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
}

/* ===== 标签页导航 ===== */
.settings-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 14px;
  border-bottom: 2px solid var(--card-border);
  align-items: center;
  position: relative;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}

.settings-tabs::-webkit-scrollbar {
  display: none;
}

.settings-tabs button {
  min-height: var(--touch-target-min);
  padding: 10px 18px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-secondary);
  transition: all var(--motion-normal) var(--ease-out-expo);
  position: relative;
  border-radius: var(--ui-radius-sm) var(--ui-radius-sm) 0 0;
}

.settings-tabs button:hover {
  color: var(--text-primary);
  background: rgba(var(--accent-primary-rgb), 0.05);
}

.settings-tabs button.active {
  color: var(--accent-primary);
  font-weight: 600;
}

.settings-tabs button.active::after {
  content: '';
  position: absolute;
  bottom: -2px;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--gradient-primary);
  border-radius: 2px 2px 0 0;
}

/* 声明按钮 */
.declaration-tab-btn {
  margin-left: auto !important;
  padding: 6px 10px !important;
  width: 34px;
  height: 34px;
  border-radius: var(--ui-radius-sm) !important;
  display: flex !important;
  align-items: center;
  justify-content: center;
  background: var(--glass-bg) !important;
  border: 1px solid var(--card-border) !important;
  color: hsl(260, 55%, 65%) !important;
  font-size: calc(14px * var(--ui-font-scale)) !important;
  transition: all var(--transition-normal) var(--ease-out-expo) !important;
  flex-shrink: 0;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.declaration-tab-btn::after {
  display: none !important;
}

.declaration-tab-btn:hover {
  background: rgba(120, 80, 200, 0.15) !important;
  border-color: rgba(120, 80, 200, 0.35) !important;
  color: hsl(260, 65%, 75%) !important;
  box-shadow: 0 0 12px rgba(120, 80, 200, 0.2);
  transform: translateY(-1px) rotate(5deg);
}

.declaration-tab-btn:active {
  transform: translateY(0) scale(0.95) !important;
}

/* ===== 界面设置 ===== */
.ui-settings {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* ===== 统一卡片样式 ===== */
.setting-card {
  /* 底座（底色 / 描边 / 圆角 / 阴影）来自全局 .ui-card，这里只留本组件的差异 */
  padding: 14px;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  transition:
    box-shadow var(--motion-fast),
    border-color var(--motion-fast),
    transform var(--motion-fast);
}

.setting-card:hover {
  box-shadow: var(--card-shadow-hover);
  border-color: rgba(var(--accent-primary-rgb), 0.14);
  transform: translateY(-1px);
}

/* 卡片标题 */
.card-title {
  margin: 0 0 12px 0;
  font-size: var(--text-base);
  font-weight: 700;
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-title i {
  font-size: calc(14px * var(--ui-font-scale));
  /* icon 也需要渐变色，但 icon 用 background-clip 比较复杂，使用 inherit */
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.language-spotlight {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 24%, var(--card-border));
  border-radius: var(--ui-radius-md);
  background: color-mix(in srgb, var(--accent-primary) 8%, var(--card-bg-strong));
  box-shadow: 0 8px 18px rgba(var(--accent-primary-rgb), 0.08);
}

.language-spotlight-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.language-spotlight-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.language-spotlight-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--text-primary);
}

.language-spotlight-title i {
  color: var(--accent-primary);
}

.language-spotlight-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--accent-primary) 30%, var(--card-border));
  background: color-mix(in srgb, var(--accent-primary) 12%, var(--control-bg));
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 600;
  color: var(--accent-primary);
}

.language-spotlight-desc {
  margin: 0;
  font-size: var(--text-xs);
  line-height: 1.5;
  color: var(--text-secondary);
}

.language-chip-group .chip {
  min-height: var(--touch-target-min);
  padding: 8px 12px;
  font-size: var(--text-sm);
  font-weight: 600;
}

/* ===== 统一行布局 ===== */
.setting-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
}

.setting-row + .setting-row {
  border-top: 1px solid var(--card-border);
}

.setting-row.compact {
  padding: 4px 0;
}

.setting-row.compact + .setting-row.compact {
  border-top: none;
}

.local-content-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.local-content-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--ui-radius-md);
  border: 1px solid var(--card-border);
  background: color-mix(in srgb, var(--card-bg-strong) 82%, transparent);
}

.local-content-item input {
  margin-top: 2px;
}

.local-content-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.local-content-title {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--text-primary);
}

.local-content-desc {
  font-size: var(--text-xs);
  line-height: 1.5;
  color: var(--text-secondary);
}

.local-content-route {
  font-size: calc(11px * var(--ui-font-scale));
  color: var(--accent-primary);
}

/* 行标签 */
.row-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  min-width: 70px;
  display: flex;
  align-items: center;
  gap: 5px;
}

.row-label.sm {
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 500;
  min-width: 42px;
}

/* 帮助链接 */
.help-link {
  color: var(--text-secondary);
  font-size: calc(13px * var(--ui-font-scale));
  transition: color var(--transition-fast) ease;
}

.help-link:hover {
  color: var(--accent-primary);
}

/* 行末数值/状态 */
.row-value {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--accent-primary);
  min-width: 42px;
  text-align: right;
  flex-shrink: 0;
}

.row-value.status {
  font-size: var(--text-xs);
  font-weight: 500;
  color: var(--text-secondary);
  min-width: 52px;
}

/* ===== Chip 按钮组 ===== */
.chip-group {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  flex: 1;
  min-width: 0;
}

.chip-group.sm {
  gap: 3px;
}

.chip {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 3px 8px;
  border: 1px solid var(--control-border);
  border-radius: var(--ui-radius-md);
  background: var(--control-bg);
  cursor: pointer;
  font-size: var(--text-xs);
  font-family: var(--font-base);
  color: var(--text-secondary);
  transition: all var(--motion-fast) var(--ease-out-expo);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chip:hover {
  background: rgba(var(--accent-primary-rgb), 0.08);
  border-color: rgba(var(--accent-primary-rgb), 0.3);
  color: var(--text-primary);
  transform: translateY(-1px);
}

.chip.active {
  background: var(--gradient-primary);
  border-color: transparent;
  color: white;
  font-weight: 600;
  box-shadow: 0 2px 10px rgba(var(--accent-primary-rgb), 0.3);
}

.chip.active:hover {
  box-shadow: 0 4px 16px rgba(var(--accent-primary-rgb), 0.4);
  transform: translateY(-2px);
}

.chip i {
  font-size: calc(14px * var(--ui-font-scale));
}

/* Mini chip（背景图选项） */
.chip.mini {
  flex: 0 1 auto;
  padding: 3px 10px;
  font-size: calc(11px * var(--ui-font-scale));
  border-radius: 4px;
  gap: 0;
}

.chip.mini.active {
  box-shadow: none;
}

/* ===== 滑条（行内） ===== */
.slider-inline {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.range-slider {
  flex: 1;
  height: 6px;
  -webkit-appearance: none;
  appearance: none;
  background: linear-gradient(90deg, var(--control-border), rgba(var(--accent-primary-rgb), 0.3));
  border-radius: 3px;
  outline: none;
  cursor: pointer;
  transition: background var(--transition-fast) ease;
}

.range-slider:hover {
  background: linear-gradient(90deg, rgba(var(--accent-primary-rgb), 0.2), rgba(var(--accent-primary-rgb), 0.5));
}

.range-slider.sm {
  height: 4px;
}

.range-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  background: var(--gradient-primary);
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 8px rgba(var(--accent-primary-rgb), 0.3);
  transition: all var(--transition-fast) ease;
  border: 2px solid white;
}

.range-slider::-webkit-slider-thumb:hover {
  transform: scale(1.15);
  box-shadow: 0 0 14px rgba(var(--accent-primary-rgb), 0.5);
}

.range-slider.sm::-webkit-slider-thumb {
  width: 14px;
  height: 14px;
}

.range-slider::-moz-range-thumb {
  width: 18px;
  height: 18px;
  background: var(--gradient-primary);
  border: 2px solid white;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 8px rgba(var(--accent-primary-rgb), 0.3);
  transition: all var(--transition-fast) ease;
}

.range-slider::-moz-range-thumb:hover {
  transform: scale(1.15);
  box-shadow: 0 0 14px rgba(var(--accent-primary-rgb), 0.5);
}

.range-slider.sm::-moz-range-thumb {
  width: 14px;
  height: 14px;
}

/* ===== Toggle Switch（开关） ===== */
.toggle-switch {
  position: relative;
  display: inline-block;
  width: 40px;
  height: 22px;
  flex-shrink: 0;
}

.toggle-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.toggle-track {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--card-border);
  border-radius: 22px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.toggle-track::before {
  content: '';
  position: absolute;
  height: 16px;
  width: 16px;
  left: 3px;
  bottom: 3px;
  background: white;
  border-radius: 50%;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.toggle-switch input:checked + .toggle-track {
  background: var(--accent-primary);
  box-shadow: 0 0 8px rgba(var(--accent-primary-rgb), 0.3);
}

.toggle-switch input:checked + .toggle-track::before {
  transform: translateX(18px);
}

.toggle-switch input:focus-visible + .toggle-track {
  box-shadow: 0 0 0 3px rgba(var(--accent-primary-rgb), 0.2);
}

/* ===== Segmented Control（三段式） ===== */
.seg-control {
  position: relative;
  display: inline-flex;
  background: var(--control-border);
  border-radius: 22px;
  padding: 2px;
  flex-shrink: 0;
  height: 26px;
}

.seg-control input[type='radio'] {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.seg-control label {
  position: relative;
  z-index: 1;
  padding: 2px 10px;
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: color 0.3s ease;
  display: flex;
  align-items: center;
  white-space: nowrap;
  user-select: none;
}

.seg-control input[type='radio']:checked + label {
  color: white;
  font-weight: 600;
}

.seg-indicator {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 2px;
  background: var(--accent-primary);
  border-radius: var(--ui-radius-lg);
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 1px 4px rgba(var(--accent-primary-rgb), 0.3);
}

/* 三段式控件 */
.seg-control:has(input[type='radio']:nth-of-type(3)) .seg-indicator {
  width: calc(33.333% - 1.33px);
}

.seg-control:has(input[type='radio']:nth-of-type(3)) input[type='radio']:nth-of-type(1):checked ~ .seg-indicator {
  transform: translateX(0);
}

.seg-control:has(input[type='radio']:nth-of-type(3)) input[type='radio']:nth-of-type(2):checked ~ .seg-indicator {
  transform: translateX(100%);
}

.seg-control:has(input[type='radio']:nth-of-type(3)) input[type='radio']:nth-of-type(3):checked ~ .seg-indicator {
  transform: translateX(200%);
}

/* 二段式控件 */
.seg-control:not(:has(input[type='radio']:nth-of-type(3))) .seg-indicator {
  width: calc(50% - 2px);
}

.seg-control:not(:has(input[type='radio']:nth-of-type(3))) input[type='radio']:nth-of-type(1):checked ~ .seg-indicator {
  transform: translateX(0);
}

.seg-control:not(:has(input[type='radio']:nth-of-type(3))) input[type='radio']:nth-of-type(2):checked ~ .seg-indicator {
  transform: translateX(100%);
}

.inline-toggle-group {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
}

/* ===== 背景图 ===== */
.bg-preview-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  min-width: 0;
}

.bg-thumb {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: var(--ui-radius-sm);
  overflow: visible;
  flex-shrink: 0;
  border: 1px solid var(--card-border);
}

.bg-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  border-radius: inherit;
}

.bg-remove-btn {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 50%;
  background: rgba(239, 68, 68, 0.85);
  color: white;
  font-size: calc(10px * var(--ui-font-scale));
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.2s ease;
  z-index: 1;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
}

.bg-remove-btn:hover {
  background: rgba(239, 68, 68, 1);
  transform: scale(1.15);
  box-shadow: 0 2px 8px rgba(239, 68, 68, 0.4);
}

.bg-controls {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

/* 背景图控制行 */
.bg-ctrl-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.bg-ctrl-label {
  font-size: calc(11px * var(--ui-font-scale));
  color: var(--text-secondary);
  white-space: nowrap;
  min-width: 36px;
  flex-shrink: 0;
}

.bg-ctrl-val {
  font-size: calc(11px * var(--ui-font-scale));
  color: var(--accent-primary);
  font-weight: 600;
  min-width: 32px;
  text-align: right;
  flex-shrink: 0;
}

.bg-option-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

/* 上传行 */
.bg-upload-row {
  display: flex;
  gap: 6px;
  align-items: center;
}

.upload-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-sm);
  background: var(--glass-bg);
  color: var(--text-secondary);
  font-size: var(--text-xs);
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.2s ease;
  position: relative;
  overflow: hidden;
}

.upload-btn:hover {
  border-color: rgba(var(--accent-primary-rgb), 0.4);
  color: var(--accent-primary);
}

.upload-btn input[type='file'] {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.url-input-group {
  flex: 1;
  display: flex;
  gap: 4px;
  min-width: 0;
}

.url-input {
  flex: 1;
  padding: 6px 10px;
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-md);
  background: var(--glass-bg);
  font-size: var(--text-xs);
  font-family: var(--font-base);
  color: var(--text-primary);
  min-width: 0;
  transition: all 0.2s ease;
}

.url-input:focus {
  outline: none;
  border-color: rgba(var(--accent-primary-rgb), 0.5);
}

.url-input::placeholder {
  color: var(--text-secondary);
  opacity: 0.5;
}

.url-confirm-btn {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: var(--ui-radius-sm);
  background: var(--gradient-primary);
  color: white;
  font-size: calc(11px * var(--ui-font-scale));
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.url-confirm-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.url-confirm-btn:hover:not(:disabled) {
  transform: scale(1.1);
}

/* ===== 辅助 API Dashboard 样式（保持不变） ===== */
.api-dashboard {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dash-card {
  background: var(--card-bg-strong);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-md);
  padding: 12px;
  box-shadow: var(--shadow-glass);
  transition: all var(--transition-fast) ease;
}

.dash-card:hover {
  box-shadow: var(--shadow-sm);
}

.dash-card.compact {
  padding: 10px 12px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--accent-primary);
  margin-bottom: 10px;
}

.card-header i {
  font-size: calc(14px * var(--ui-font-scale));
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.card-hint-inline {
  margin-left: auto;
  font-size: var(--text-xs);
  font-weight: 400;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  gap: 4px;
}

.api-header-desc {
  margin: -2px 0 10px;
  font-size: var(--text-xs);
  color: var(--text-secondary);
  line-height: 1.5;
}

.mode-toggle,
.toggle-group {
  display: flex;
  gap: 8px;
}

.mode-btn-horizontal,
.toggle-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-sm);
  background: var(--glass-bg);
  cursor: pointer;
  font-size: var(--text-xs);
  font-family: var(--font-base);
  color: var(--text-secondary);
  transition: all var(--transition-fast) var(--ease-out-expo);
}

.mode-btn-horizontal:hover,
.toggle-btn:hover {
  border-color: rgba(var(--accent-primary-rgb), 0.3);
  color: var(--text-primary);
  background: rgba(var(--accent-primary-rgb), 0.05);
}

.mode-btn-horizontal.active,
.toggle-btn.active {
  background: var(--gradient-primary);
  border-color: transparent;
  color: white;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(var(--accent-primary-rgb), 0.25);
}

.config-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.config-row.full {
  width: 100%;
}

.config-row label {
  width: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}

.config-row input,
.config-row select {
  flex: 1;
  min-height: var(--touch-target-min);
  padding: 8px 12px;
  border: 1px solid var(--control-border);
  border-radius: var(--ui-radius-md);
  background: var(--control-bg);
  font-size: var(--text-sm);
  font-family: var(--font-base);
  color: var(--text-primary);
  transition: all var(--motion-fast) ease;
}

.config-row input:focus,
.config-row select:focus {
  outline: none;
  border-color: rgba(var(--accent-primary-rgb), 0.5);
  box-shadow: 0 0 0 3px rgba(var(--accent-primary-rgb), 0.1);
}

.config-row input:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.model-select {
  flex: 1 !important;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 只留尺寸：底色 / 描边 / 圆角 / 悬停 / 禁用态都来自全局 .ui-icon-btn
   （弹窗里的同类按钮尺寸不同，公共类不锁死宽高） */
.inline-icon-btn {
  width: 40px;
  height: 38px;
}

.action-row-combined {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.save-btn-inline {
  flex: 1;
  margin-left: auto;
}

.api-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* ─── 使用方式：主 API / 辅助 API 勾选 ─── */
.api-role-block {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-md);
  background: var(--card-bg-strong);
}

.api-role-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-primary);
}

.api-role-head small {
  font-size: var(--text-xs);
  font-weight: 400;
  color: var(--text-tertiary);
}

.api-role-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.api-role-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px;
  border-radius: var(--ui-radius-sm);
}

.api-role-row.active {
  background: var(--control-bg);
}

/* 勾选框：图标字体是精简子集，里面没有方形勾选图标，所以这里直接用 CSS 画，
   否则勾没勾上完全看不出来 */
.api-role-check {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--text-tertiary);
  border-radius: 4px;
  font-size: 11px;
  line-height: 1;
  color: transparent;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.api-role-row.active .api-role-check {
  background: var(--accent-primary);
  border-color: var(--accent-primary);
  color: #fff;
}

.api-role-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 6px 8px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: var(--text-sm);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.api-role-toggle span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.api-role-order {
  flex-shrink: 0;
  font-size: var(--text-xs);
  color: var(--text-tertiary);
  white-space: nowrap;
}

.api-switch-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--card-border);
  font-size: var(--text-sm);
  color: var(--text-primary);
}

/* 同组里只有第一行给分隔线，后面的行紧跟上一条 */
.api-switch-row + .api-switch-row {
  margin-top: 10px;
  padding-top: 0;
  border-top: 0;
}

.api-switch-label {
  min-width: 104px;
  flex-shrink: 0;
}

.api-switch-hint {
  font-size: var(--text-xs);
  color: var(--text-tertiary);
}

/* 开关后面的说明居右，与文生图那边的排版一致。
   只作用于紧跟在开关后的说明，秒数行的「秒」单位不受影响。 */
.api-switch-row .toggle-switch + .api-switch-hint {
  margin-left: auto;
  text-align: right;
}

.api-first-token-timeout-input {
  width: 76px;
  padding: 6px 10px;
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-md);
  background: var(--glass-bg);
  font-size: var(--text-xs);
  font-family: var(--font-base);
  color: var(--text-primary);
  text-align: center;
  transition: all 0.2s ease;
}

.api-first-token-timeout-input:focus {
  outline: none;
  border-color: rgba(var(--accent-primary-rgb), 0.5);
}

/* ─── 功能设置 · 上下文裁剪 ─── */
.card-hint {
  margin: 0 0 var(--ui-space-2) 0;
  font-size: calc(var(--ui-fs-body) * var(--ui-font-scale));
  color: var(--ui-dim);
}

.snapshot-trim-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-2);
  min-height: calc(24px * var(--ui-font-scale));
  margin-top: var(--ui-space-2);
}

.snapshot-trim-player-data-group {
  min-inline-size: 0;
  margin: 0;
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-md);
  background: var(--card-bg-strong);
  padding: var(--ui-space-2);
}

.snapshot-trim-group-title {
  margin: 0;
  padding: 0 var(--ui-space-1);
  font-size: calc(var(--ui-fs-body) * var(--ui-font-scale));
  font-weight: 600;
  color: var(--ui-text);
}

.snapshot-trim-player-data-group .card-hint {
  margin-top: var(--ui-space-1);
}

.snapshot-trim-npc-group {
  margin-top: var(--ui-space-2);
  padding-top: var(--ui-space-1);
  border-top: 1px solid var(--card-border);
}

.snapshot-trim-label {
  font-size: calc(var(--ui-fs-body) * var(--ui-font-scale));
  line-height: 1.35;
  color: var(--ui-text);
}

.api-item {
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-md);
  background: var(--card-bg-strong);
  padding: 10px;
}

.api-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.api-item-title {
  border: none;
  background: transparent;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 0;
}

.api-item-title small {
  color: var(--text-secondary);
}

.api-item-actions {
  display: flex;
  gap: 6px;
}

.api-item-body {
  margin-top: 10px;
}

.item-toggle-group {
  margin-bottom: 8px;
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
  font-size: var(--text-sm);
  font-family: var(--font-base);
  font-weight: 500;
  transition: all var(--transition-fast) var(--ease-out-expo);
}

.icon-btn.primary {
  flex: 1;
  background: var(--gradient-primary);
  color: white;
  box-shadow: 0 2px 8px rgba(var(--accent-primary-rgb), 0.2);
}

.icon-btn.primary:hover:not(:disabled) {
  box-shadow: 0 4px 14px rgba(var(--accent-primary-rgb), 0.35);
  transform: translateY(-1px);
}

.icon-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* 结果提示条 */
.result-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: var(--ui-radius-md);
  font-size: var(--text-sm);
  margin-top: 8px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  animation: fadeInUp 250ms var(--ease-out-expo);
}

.result-bar.success {
  background: rgba(34, 197, 94, 0.1);
  color: hsl(142, 71%, 45%);
  border: 1px solid rgba(34, 197, 94, 0.25);
}

.result-bar.error {
  background: rgba(239, 68, 68, 0.1);
  color: hsl(0, 84%, 60%);
  border: 1px solid rgba(239, 68, 68, 0.25);
}

.settings-management-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.settings-management-panel .summary-card,
.settings-management-panel .asset-card,
.settings-management-panel .settings-status-card,
.settings-management-panel .worldbook-entry-list-card,
.settings-management-panel .preset-detail-note-card {
  border-radius: var(--ui-radius-lg);
  border: 1px solid color-mix(in srgb, var(--accent-primary) 12%, var(--card-border));
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.03), transparent 28%),
    color-mix(in srgb, var(--card-bg-strong) 88%, transparent);
  box-shadow: var(--card-shadow);
}

.settings-management-panel .summary-card,
.settings-management-panel .settings-status-card,
.settings-management-panel .asset-card,
.settings-management-panel .worldbook-entry-list-card,
.settings-management-panel .preset-detail-note-card {
  padding: 14px;
}

.settings-management-panel .summary-card,
.settings-management-panel .settings-status-card,
.settings-management-panel .asset-card,
.settings-management-panel .worldbook-entry-list-card {
  display: flex;
  flex-direction: column;
}

.settings-management-panel .summary-card,
.settings-management-panel .settings-status-card {
  gap: 6px;
}

.settings-management-panel .asset-card,
.settings-management-panel .worldbook-entry-list-card {
  gap: 12px;
}

.settings-management-panel .settings-status-card p,
.settings-management-panel .asset-description,
.settings-management-panel .workspace-help-text,
.settings-management-panel .preset-section-note,
.settings-management-panel .archive-message-note p,
.settings-management-panel .preset-detail-note-card p {
  margin: 0;
  color: var(--text-secondary);
  line-height: 1.6;
  font-size: calc(12px * var(--ui-font-scale));
}

.settings-management-panel .summary-label,
.settings-management-panel .asset-meta,
.settings-management-panel .status-hint {
  color: var(--text-tertiary);
  font-size: calc(11px * var(--ui-font-scale));
  line-height: 1.45;
  letter-spacing: 0.04em;
}

.settings-management-panel .tag-chip,
.settings-management-panel .source-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 999px;
  font-size: calc(12px * var(--ui-font-scale));
  line-height: 1;
}

.settings-management-panel .tag-chip {
  background: rgba(var(--accent-primary-rgb), 0.08);
  color: var(--text-secondary);
}

.settings-management-panel .source-badge.builtin {
  background: rgba(var(--accent-success-rgb), 0.14);
  color: var(--accent-success);
}

.settings-management-panel .settings-managed-chip {
  background: rgba(var(--accent-secondary-rgb), 0.14);
  color: var(--accent-secondary);
}

/* 「已修改」标识：跟「设置管理」同形，用提醒色把它挑出来 */
.settings-management-panel .content-override-chip {
  background: rgba(var(--accent-warning-rgb), 0.16);
  color: var(--accent-warning);
}

.settings-management-panel .compact-system-content-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

/* 自动存档标识：跟手动存档的 tag-chip 同形，只换一套颜色把它挑出来 */
.settings-management-panel .auto-archive-chip {
  background: rgba(var(--accent-secondary-rgb), 0.14);
  color: var(--accent-secondary);
}

.settings-management-panel .primary-btn,
.settings-management-panel .ghost-btn {
  border: 1px solid rgba(var(--accent-primary-rgb), 0.14);
  background: color-mix(in srgb, var(--card-bg-strong) 76%, transparent);
  color: var(--text-secondary);
  border-radius: var(--ui-radius-sm);
  padding: 10px 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition:
    transform var(--motion-fast),
    border-color var(--motion-fast),
    background var(--motion-fast),
    color var(--motion-fast);
}

.settings-management-panel .ghost-btn:hover,
.settings-management-panel .primary-btn:hover:not(:disabled) {
  color: var(--accent-primary);
  border-color: rgba(var(--accent-primary-rgb), 0.3);
  background: rgba(var(--accent-primary-rgb), 0.1);
}

.settings-management-panel .primary-btn {
  color: #fff;
  background: linear-gradient(135deg, rgba(var(--accent-primary-rgb), 0.92), rgba(var(--accent-secondary-rgb), 0.9));
  border-color: transparent;
}

.settings-management-panel .primary-btn:hover:not(:disabled) {
  color: #fff;
  transform: translateY(-1px);
}

.settings-management-panel .ghost-btn:disabled,
.settings-management-panel .primary-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.settings-management-panel .danger-btn {
  border-color: rgba(var(--accent-danger-rgb), 0.24);
  color: var(--accent-danger);
}

.settings-management-panel .danger-btn:hover:not(:disabled) {
  border-color: rgba(var(--accent-danger-rgb), 0.34);
  background: rgba(var(--accent-danger-rgb), 0.08);
  color: var(--accent-danger);
}

.settings-management-panel .button-group-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.settings-management-panel .file-input-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.settings-management-panel .preset-browser-head,
.settings-management-panel .asset-card-head,
.settings-management-panel .content-section-head {
  display: flex;
  justify-content: space-between;
  gap: 10px 12px;
  align-items: flex-start;
  flex-wrap: wrap;
}

.settings-management-panel .preset-browser-head > div,
.settings-management-panel .asset-card-head > div,
.settings-management-panel .content-section-head > div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.settings-management-panel .preset-browser-head h5,
.settings-management-panel .content-section-head h5 {
  margin: 0;
  color: var(--text-primary);
  line-height: 1.24;
}

.settings-management-panel .status-grid,
.settings-management-panel .asset-grid {
  display: grid;
  gap: 12px;
}

.settings-management-panel .archive-action-grid,
.settings-management-panel .archive-grid {
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
}

.settings-management-panel .archive-action-card {
  justify-content: space-between;
}

/* 阶段总结归档卡：内容比旁边两张动作卡多，给大一点的间距 */
.settings-management-panel .stage-summary-card {
  gap: 10px;
  margin-top: 12px;
}

.settings-management-panel .stage-summary-card .worldbook-select {
  max-width: 220px;
}

.settings-management-panel .asset-title-wrap {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
}

.settings-management-panel .asset-title {
  color: var(--text-primary);
  font-weight: 600;
}

.settings-management-panel .archive-meta-grid {
  display: grid;
  gap: 6px;
}

.settings-management-panel .archive-id,
.settings-management-panel .break-all {
  word-break: break-all;
}

.settings-management-panel .compact-summary-item {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border-radius: var(--ui-radius-md);
  border: 1px solid rgba(var(--accent-primary-rgb), 0.08);
  background: color-mix(in srgb, var(--accent-primary) 6%, var(--card-bg-strong));
}

.settings-management-panel .compact-summary-item dt {
  margin: 0;
  color: var(--text-tertiary);
  font-size: calc(12px * var(--ui-font-scale));
  line-height: 1.45;
}

.settings-management-panel .compact-summary-item dd {
  margin: 0;
  color: var(--text-primary);
  font-weight: 600;
  line-height: 1.45;
}

.settings-management-panel .archive-overview-card {
  gap: 10px;
  background:
    linear-gradient(180deg, rgba(var(--accent-primary-rgb), 0.065), rgba(var(--accent-primary-rgb), 0.02)),
    color-mix(in srgb, var(--card-bg-strong) 88%, transparent);
}

.settings-management-panel .archive-overview-head {
  align-items: flex-start;
}

.settings-management-panel .archive-compact-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.settings-management-panel .archive-current-snapshot-item {
  background: rgba(var(--accent-primary-rgb), 0.05);
}

.settings-management-panel .archive-message-note {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 11px 12px;
  border-radius: var(--ui-radius-md);
  border: 1px dashed rgba(var(--accent-primary-rgb), 0.14);
  background: rgba(var(--accent-primary-rgb), 0.025);
}

.settings-management-panel .archive-message-preview {
  color: var(--text-secondary);
  font-size: calc(12px * var(--ui-font-scale));
  line-height: 1.7;
}

.settings-management-panel .archive-status-card--info {
  background: rgba(var(--accent-primary-rgb), 0.08);
}

.settings-management-panel .archive-status-card--error {
  background: rgba(var(--accent-danger-rgb), 0.08);
}

.settings-management-panel .empty-state {
  padding: 28px 20px;
  text-align: center;
  color: var(--text-secondary);
  border-radius: var(--ui-radius-lg);
  border: 1px dashed rgba(var(--accent-primary-rgb), 0.2);
  background: color-mix(in srgb, var(--card-bg-strong) 72%, transparent);
}

.settings-management-panel .empty-state.compact-empty {
  padding: 18px 14px;
}

.settings-management-panel .worldbook-workspace-shell {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  align-items: start;
}

.settings-management-panel .worldbook-compact-card {
  gap: 8px;
}

.settings-management-panel .worldbook-entry-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 620px;
  overflow-y: auto;
  padding-right: 4px;
}

.settings-management-panel .compact-worldbook-list {
  gap: 7px;
  max-height: none;
  padding-right: 0;
}

.settings-management-panel .worldbook-entry-item {
  border: 1px solid rgba(var(--accent-primary-rgb), 0.12);
  border-radius: var(--ui-radius-md);
  background: color-mix(in srgb, var(--accent-primary) 5%, var(--card-bg-strong));
  color: inherit;
  text-align: left;
  transition:
    transform var(--motion-fast),
    border-color var(--motion-fast),
    background var(--motion-fast),
    box-shadow var(--motion-fast);
}

.settings-management-panel .worldbook-entry-item:hover,
.settings-management-panel .worldbook-entry-item.active {
  border-color: rgba(var(--accent-primary-rgb), 0.28);
  background: color-mix(in srgb, var(--accent-primary) 9%, var(--card-bg-strong));
  box-shadow: 0 10px 20px rgba(var(--accent-primary-rgb), 0.09);
  transform: translateY(-1px);
}

.settings-management-panel .compact-worldbook-item {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 11px;
}

.settings-management-panel .compact-worldbook-item-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 7px;
}

.settings-management-panel .compact-worldbook-trigger {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: var(--ui-radius-md);
}

.settings-management-panel .compact-worldbook-trigger:focus-visible,
.settings-management-panel .compact-icon-btn:focus-visible,
.settings-management-panel .compact-toggle-btn:focus-visible,
.settings-management-panel .route-segment-btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(var(--accent-primary-rgb), 0.14);
}

.settings-management-panel .preset-entry-order {
  min-width: 44px;
  padding-top: 2px;
  color: var(--accent-primary);
  font-size: calc(12px * var(--ui-font-scale));
  font-weight: 700;
}

.settings-management-panel .compact-order {
  min-width: 34px;
  padding-top: 0;
}

.settings-management-panel .system-order {
  min-width: 30px;
  font-size: calc(10px * var(--ui-font-scale));
}

.settings-management-panel .worldbook-entry-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.settings-management-panel .compact-worldbook-copy {
  gap: 3px;
}

.settings-management-panel .compact-worldbook-title-line,
.settings-management-panel .compact-worldbook-meta-line {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  min-width: 0;
}

.settings-management-panel .compact-worldbook-title-line strong {
  color: var(--text-primary);
  font-size: calc(12.5px * var(--ui-font-scale));
  line-height: 1.28;
  letter-spacing: 0.01em;
  min-width: 0;
  flex: 1 1 180px;
}

.settings-management-panel .entry-enabled-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: calc(11px * var(--ui-font-scale));
  line-height: 1;
  font-weight: 700;
}

.settings-management-panel .compact-badge {
  padding: 4px 8px;
  font-size: calc(10px * var(--ui-font-scale));
}

.settings-management-panel .entry-enabled-badge.enabled {
  background: rgba(var(--accent-success-rgb), 0.14);
  color: var(--accent-success);
}

.settings-management-panel .entry-enabled-badge.disabled {
  background: rgba(var(--accent-danger-rgb), 0.12);
  color: var(--accent-danger);
}

.settings-management-panel .compact-tag {
  padding: 3px 7px;
  font-size: calc(10px * var(--ui-font-scale));
}

.settings-management-panel .compact-worldbook-preview {
  min-width: 0;
  color: var(--text-secondary);
  font-size: calc(11px * var(--ui-font-scale));
  line-height: 1.3;
  flex: 1 1 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.92;
}

.settings-management-panel .compact-worldbook-chevron {
  margin-top: 4px;
  color: var(--text-tertiary);
  font-size: calc(12px * var(--ui-font-scale));
  flex-shrink: 0;
}

.settings-management-panel .worldbook-editor-head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.settings-management-panel .compact-worldbook-actions {
  flex-shrink: 0;
  gap: 6px;
  justify-content: flex-end;
}

.settings-management-panel .compact-icon-btn {
  width: 32px;
  min-width: 32px;
  height: 32px;
}

.settings-management-panel .icon-only-btn {
  padding: 0;
}

.settings-management-panel .toggle-switch {
  position: relative;
  display: inline-flex;
  width: 44px;
  height: 24px;
  flex-shrink: 0;
}

.settings-management-panel .compact-toggle-switch {
  width: 40px;
  height: 22px;
}

.settings-management-panel .toggle-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.settings-management-panel .toggle-track {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  background: rgba(var(--accent-primary-rgb), 0.16);
  transition: background var(--motion-fast);
}

.settings-management-panel .toggle-track::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 4px 10px rgba(15, 23, 42, 0.2);
  transition: transform var(--motion-fast);
}

.settings-management-panel .compact-toggle-switch .toggle-track::after {
  top: 2px;
  left: 2px;
}

.settings-management-panel .toggle-switch input:checked + .toggle-track {
  background: rgba(var(--accent-primary-rgb), 0.42);
}

.settings-management-panel .toggle-switch input:checked + .toggle-track::after {
  transform: translateX(20px);
}

.settings-management-panel .compact-toggle-switch input:checked + .toggle-track::after {
  transform: translateX(18px);
}

.settings-management-panel .worldbook-editor-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(140px, 0.8fr);
  gap: 7px;
}

.settings-management-panel .worldbook-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.settings-management-panel .worldbook-field-wide,
.settings-management-panel .worldbook-field-body {
  grid-column: 1 / -1;
}

.settings-management-panel .worldbook-input,
.settings-management-panel .worldbook-select,
.settings-management-panel .worldbook-textarea {
  width: 100%;
  min-height: 44px;
  border: 1px solid rgba(var(--accent-primary-rgb), 0.14);
  border-radius: var(--ui-radius-md);
  background: rgba(var(--accent-primary-rgb), 0.03);
  color: var(--text-primary);
  padding: 9px 12px;
  font: inherit;
  transition:
    border-color var(--motion-fast),
    background var(--motion-fast),
    box-shadow var(--motion-fast);
}

.settings-management-panel .worldbook-textarea {
  min-height: 160px;
  line-height: 1.55;
  resize: vertical;
}

.settings-management-panel .compact-worldbook-textarea-readonly {
  color: var(--text-secondary);
}

.settings-management-panel .worldbook-input:hover,
.settings-management-panel .worldbook-select:hover,
.settings-management-panel .worldbook-textarea:hover {
  border-color: rgba(var(--accent-primary-rgb), 0.28);
}

.settings-management-panel .worldbook-input:focus,
.settings-management-panel .worldbook-select:focus,
.settings-management-panel .worldbook-textarea:focus {
  outline: none;
  border-color: rgba(var(--accent-primary-rgb), 0.4);
  box-shadow: 0 0 0 3px rgba(var(--accent-primary-rgb), 0.12);
  background: rgba(var(--accent-primary-rgb), 0.06);
}

.settings-management-panel .preset-detail-note-card {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  background: rgba(var(--accent-primary-rgb), 0.07);
}

.settings-management-panel .preset-detail-note-card i {
  color: var(--accent-primary);
  margin-top: 2px;
}

.settings-management-panel .compact-worldbook-note {
  padding: 9px 11px;
  border-radius: var(--ui-radius-md);
}

.settings-management-panel .compact-worldbook-expand {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 7px;
  border-top: 1px solid rgba(var(--accent-primary-rgb), 0.09);
}

.settings-management-panel .route-segment-control {
  display: inline-grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  padding: 3px;
  border-radius: var(--ui-radius-md);
  background: rgba(var(--accent-primary-rgb), 0.055);
  border: 1px solid rgba(var(--accent-primary-rgb), 0.1);
}

.settings-management-panel .route-segment-control-system {
  width: 100%;
  margin-top: -2px;
  margin-bottom: 2px;
}

.settings-management-panel .route-segment-btn {
  min-height: 32px;
  padding: 6px 8px;
  border: none;
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 600;
  cursor: pointer;
  transition:
    background var(--motion-fast),
    color var(--motion-fast),
    box-shadow var(--motion-fast),
    transform var(--motion-fast);
}

.settings-management-panel .route-segment-btn:hover {
  color: var(--text-primary);
  background: rgba(var(--accent-primary-rgb), 0.08);
}

.settings-management-panel .route-segment-btn.active {
  background: linear-gradient(135deg, rgba(var(--accent-primary-rgb), 0.92), rgba(var(--accent-secondary-rgb), 0.78));
  color: white;
  box-shadow: 0 8px 18px rgba(var(--accent-primary-rgb), 0.2);
}

.settings-management-panel .route-segment-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.settings-management-panel .route-segment-btn:disabled:hover {
  color: var(--text-secondary);
  background: transparent;
  box-shadow: none;
}

.settings-management-panel .compact-system-toggle {
  min-height: 32px;
  padding: 6px 10px;
  font-size: calc(11px * var(--ui-font-scale));
}

.settings-management-panel .compact-system-meta-line {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--text-secondary);
  font-size: calc(11px * var(--ui-font-scale));
  line-height: 1.45;
  padding-inline: 2px;
}

.settings-management-panel .compact-action-btn {
  min-height: 36px;
  padding: 7px 11px;
}

.settings-management-panel .worldbook-system-section {
  gap: 12px;
}

/* ===== 滚动条 ===== */
.settings-panel::-webkit-scrollbar {
  width: 5px;
}

.settings-panel::-webkit-scrollbar-track {
  background: transparent;
}

.settings-panel::-webkit-scrollbar-thumb {
  background: rgba(var(--accent-primary-rgb), 0.3);
  border-radius: 3px;
}

.settings-panel::-webkit-scrollbar-thumb:hover {
  background: rgba(var(--accent-primary-rgb), 0.5);
}

/* ===== 移动端响应式 ===== */
@media (max-width: 768px) {
  .settings-tabs button {
    flex: 0 0 auto;
    padding: 9px 12px;
    font-size: var(--text-xs);
  }

  .declaration-tab-btn {
    width: 30px;
    height: 30px;
    padding: 4px !important;
  }

  .setting-card {
    padding: 12px;
  }

  .bg-preview-row,
  .bg-upload-row {
    flex-wrap: wrap;
  }

  .action-row-combined {
    flex-wrap: wrap;
  }

  .save-btn-inline {
    width: 100%;
    margin-left: 0;
  }

  .settings-management-panel .preset-browser-head,
  .settings-management-panel .asset-card-head,
  .settings-management-panel .content-section-head {
    flex-direction: column;
  }

  .settings-management-panel .content-section-head {
    align-items: flex-start;
  }

  .settings-management-panel .worldbook-editor-grid,
  .settings-management-panel .archive-action-grid,
  .settings-management-panel .archive-grid {
    grid-template-columns: 1fr;
  }

  .settings-management-panel .compact-worldbook-item-head {
    flex-direction: column;
    align-items: stretch;
  }

  .settings-management-panel .compact-worldbook-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .settings-management-panel .compact-worldbook-preview {
    white-space: normal;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .settings-management-panel .route-segment-control {
    width: 100%;
  }
}

@media (max-width: 420px) {
  /* 含 chip-group 的行：改为上下两行布局 */
  .setting-row.stacked {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .setting-row.stacked .row-label {
    min-width: unset;
  }

  /* 字体按钮：窄屏下每行 3 个 */
  .setting-row.stacked .chip-group .chip {
    flex: 0 1 calc(33.333% - 4px);
    min-width: 0;
    padding: 5px 4px;
    font-size: calc(12px * var(--ui-font-scale));
  }

  /* 滑条行：标签固定宽度缩小 */
  .setting-row.slider-row .row-label {
    min-width: 56px;
    font-size: calc(12px * var(--ui-font-scale));
  }

  .setting-row.slider-row .row-value {
    min-width: 30px;
    font-size: calc(12px * var(--ui-font-scale));
  }

  /* 背景图缩略图缩小 */
  .bg-thumb {
    width: 52px;
    height: 52px;
  }

  /* API 标签页：缩小字体防止溢出 */
  .config-row input,
  .config-row select {
    font-size: calc(11px * var(--ui-font-scale));
    padding: 6px 8px;
  }

  .model-select {
    font-size: calc(11px * var(--ui-font-scale)) !important;
  }

  .card-hint-inline {
    font-size: calc(10px * var(--ui-font-scale));
  }

  .mode-btn-horizontal span,
  .toggle-btn span {
    font-size: calc(11px * var(--ui-font-scale));
  }

  .config-row label {
    width: 24px;
  }
}

/* ===== 无障碍 / 减少动画 ===== */
@media (prefers-reduced-motion: reduce) {
  .chip:hover,
  .chip.active:hover {
    transform: none;
  }

  .declaration-tab-btn:hover {
    transform: none !important;
  }

  .result-bar {
    animation: none;
  }
}
</style>
