<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useCategoriesStore } from '../stores/categories'
import { useToastStore } from '../stores/toast'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'
import FcEmpty from '../components/ui/FcEmpty.vue'

const store = useCategoriesStore()
const toast = useToastStore()
const COLORS = ['#6E56F0', '#2D9CF0', '#12B886', '#F59F00', '#E64980', '#20C4C4', '#94A3B8']

onMounted(() => { if (supabaseReady) store.load().catch((e) => toast.show(e.message, 'error')) })

const sheet = ref(false)
const busy = ref(false)
const form = reactive({ editingId: null, name: '', color: COLORS[0], kind: 'expense', parentId: null, parentName: '' })

function openNewRoot(kind) {
  Object.assign(form, { editingId: null, name: '', color: COLORS[0], kind, parentId: null, parentName: '' })
  sheet.value = true
}
function openNewSub(parent) {
  Object.assign(form, { editingId: null, name: '', color: parent.color || COLORS[0], kind: parent.kind, parentId: parent.id, parentName: parent.name })
  sheet.value = true
}
function openEdit(cat) {
  Object.assign(form, { editingId: cat.id, name: cat.name, color: cat.color || COLORS[0], kind: cat.kind, parentId: cat.parent_id, parentName: '' })
  sheet.value = true
}
async function save() {
  if (!form.name.trim()) { toast.show('Dê um nome à categoria.', 'error'); return }
  busy.value = true
  try {
    if (form.editingId) {
      await store.editCategory(form.editingId, { name: form.name.trim(), color: form.color })
      toast.show('Categoria atualizada.')
    } else {
      await store.addCategory({ name: form.name.trim(), color: form.color, kind: form.kind, parent_id: form.parentId })
      toast.show('Categoria criada.')
    }
    sheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
async function archive(cat) {
  try { await store.archiveCategory(cat.id); toast.show('Categoria arquivada.') }
  catch (e) { toast.show(e.message, 'error') }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para criar categorias.</p>

    <div class="head">
      <div>
        <p class="eyebrow">Categorias</p>
        <p class="sub muted">Classifique seus lançamentos. Crie subcategorias dentro de cada categoria.</p>
      </div>
    </div>

    <FcEmpty v-if="store.loaded && store.active.length === 0"
             title="Nenhuma categoria ainda"
             hint="Você começa do zero — crie as categorias do seu jeito, de despesa e de receita.">
      <FcButton @click="openNewRoot('expense')">Categoria de despesa</FcButton>
      <FcButton variant="line" @click="openNewRoot('income')">Categoria de receita</FcButton>
    </FcEmpty>

    <template v-else>
      <section v-for="grp in [{ kind: 'expense', label: 'Despesas' }, { kind: 'income', label: 'Receitas' }]" :key="grp.kind">
        <div class="sec-h">
          <h3>{{ grp.label }}</h3>
          <button class="add" @click="openNewRoot(grp.kind)">+ Nova</button>
        </div>
        <div class="cat-list">
          <template v-for="root in store.rootsByKind(grp.kind)" :key="root.id">
            <div class="cat-row">
              <span class="dot" :style="{ background: root.color || 'var(--brand)' }" />
              <span class="cname">{{ root.name }}</span>
              <span class="acts">
                <button class="mini" @click="openNewSub(root)">+ Sub</button>
                <button class="mini" @click="openEdit(root)">Editar</button>
                <button class="mini" @click="archive(root)">Arquivar</button>
              </span>
            </div>
            <div v-for="sub in store.childrenOf(root.id)" :key="sub.id" class="cat-row sub">
              <span class="dot sm" :style="{ background: sub.color || 'var(--brand)' }" />
              <span class="cname">{{ sub.name }}</span>
              <span class="acts">
                <button class="mini" @click="openEdit(sub)">Editar</button>
                <button class="mini" @click="archive(sub)">Arquivar</button>
              </span>
            </div>
          </template>
          <p v-if="store.rootsByKind(grp.kind).length === 0" class="empty-line muted">Nenhuma categoria de {{ grp.label.toLowerCase() }}.</p>
        </div>
      </section>
    </template>
  </div>

  <FcSheet :open="sheet" :title="form.editingId ? 'Editar categoria' : (form.parentId ? 'Nova subcategoria' : 'Nova categoria')" @close="sheet = false">
    <form @submit.prevent="save" class="form">
      <p v-if="form.parentId && !form.editingId" class="parent muted">Dentro de <b>{{ form.parentName }}</b></p>
      <FcField v-if="!form.editingId && !form.parentId" label="Tipo">
        <select v-model="form.kind">
          <option value="expense">Despesa</option>
          <option value="income">Receita</option>
        </select>
      </FcField>
      <FcField label="Nome"><input v-model="form.name" type="text" placeholder="Ex.: Moradia" required /></FcField>
      <div class="field-lbl">Cor</div>
      <div class="swatches">
        <button v-for="c in COLORS" :key="c" type="button" class="sw" :class="{ on: form.color === c }"
                :style="{ background: c }" @click="form.color = c" :aria-label="'Cor ' + c" />
      </div>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar' }}</FcButton>
    </form>
  </FcSheet>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.sub { font-size: 12.5px; margin: 4px 0 0; max-width: 60ch; }
.sec-h { display: flex; align-items: center; justify-content: space-between; margin: 8px 2px 10px; }
.sec-h h3 { margin: 0; font-size: 16px; font-weight: 730; letter-spacing: -.01em; }
.add { font: inherit; font-size: 13px; font-weight: 650; color: var(--brand); background: none; border: none; cursor: pointer; }
.cat-list { display: flex; flex-direction: column; background: var(--surface); border: 1px solid var(--hairline); border-radius: var(--r-lg); overflow: hidden; }
.cat-row { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-top: 1px solid var(--hairline); }
.cat-row:first-child { border-top: none; }
.cat-row.sub { padding-left: 34px; background: var(--surface-2); }
.dot { width: 12px; height: 12px; border-radius: 4px; flex: none; }
.dot.sm { width: 9px; height: 9px; }
.cname { flex: 1; font-size: 14px; font-weight: 600; }
.cat-row.sub .cname { font-weight: 550; font-size: 13.5px; }
.acts { display: flex; gap: 6px; }
.mini { font: inherit; font-size: 12px; font-weight: 650; padding: 5px 10px; border-radius: 8px; border: 1px solid var(--hairline); background: var(--surface); color: var(--text-2); cursor: pointer; }
.mini:hover { color: var(--brand); border-color: var(--brand); }
.empty-line { padding: 14px 16px; font-size: 13px; margin: 0; }

.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 6px; }
.parent { font-size: 13px; margin: 0; }
.field-lbl { font-size: 12px; font-weight: 650; color: var(--text-2); margin-bottom: -4px; }
.swatches { display: flex; gap: 8px; }
.sw { width: 28px; height: 28px; border-radius: 8px; border: 2px solid transparent; cursor: pointer; }
.sw.on { border-color: var(--text); }
</style>
