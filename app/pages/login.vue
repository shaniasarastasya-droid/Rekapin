<script setup lang="ts">
import type { Role } from '#shared/types/internship'

definePageMeta({ layout: 'default' })

const route = useRoute()
const router = useRouter()
const { hydrate, login } = useRekapinStore()

const initialRole = computed<Role>(() => (route.query.role === 'pembimbing' ? 'pembimbing' : 'magang'))
const role = ref<Role>(initialRole.value)
const nama = ref('')
const password = ref('')
const error = ref('')

watch(initialRole, (value) => {
  role.value = value
  error.value = ''
})

const demoAccounts = [
  { role: 'magang' as Role, no: '01', emoji: '🎒', label: 'Mahasiswa Magang', name: 'Nadia Putri Ramadhani' },
  { role: 'pembimbing' as Role, no: '02', emoji: '📋', label: 'Pembimbing', name: 'Ibu Sari Wulandari' },
]

function go(roleToUse: Role) {
  hydrate()
  login(roleToUse)
  router.push(roleToUse === 'magang' ? '/magang' : '/pembimbing')
}

function submit() {
  if (!nama.value.trim()) {
    error.value = 'Isi nama dulu ya.'
    return
  }
  go(role.value)
}
</script>

<template>
  <section class="max-w-5xl mx-auto px-4 py-8 sm:py-12">
    <div
      class="relative overflow-hidden rounded-[36px] bg-[#FAF7F2] border-2 border-[#E2D4C5] shadow-[0_12px_32px_rgba(42,38,35,0.06)] p-6 sm:p-10 mb-8"
    >
      <div aria-hidden="true" class="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-[#E6D7C5]/55"></div>
      <div aria-hidden="true" class="pointer-events-none absolute -bottom-14 -left-10 w-40 h-40 rounded-full bg-[#DFCEBA]/40"></div>

      <div class="relative z-10 flex flex-col md:flex-row items-center justify-center gap-6 text-center md:text-left">
        <div class="mascot-stage shrink-0">
          <div class="mascot-stage-inner !px-4 !py-3">
            <RekapinMascot size="sm" />
          </div>
        </div>
        <div class="max-w-lg">
          <span class="chip chip-accent">🔑 Masuk ke Rekapin!</span>
          <h1 class="font-black text-3xl sm:text-4xl text-[#1E1B18] mt-3 mb-2 leading-tight">
            Senang kamu balik lagi!
          </h1>
          <p class="text-[#4A433C] m-0 leading-relaxed">
            Pilih peranmu di bawah, atau langsung coba masuk kilat dengan akun demo yang sudah siap dipakai.
          </p>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch max-w-4xl mx-auto">
      <div class="notebook-card notebook-card--static p-7 sm:p-8 flex flex-col justify-between h-full">
        <div>
          <div class="grid grid-cols-2 gap-2 p-1.5 rounded-full bg-[#EFE6DC] border border-[#DFD1C2] mb-6">
            <button
              v-for="r in (['magang', 'pembimbing'] as Role[])"
              :key="r"
              type="button"
              class="tab-btn w-full"
              :class="role === r ? 'tab-btn--active' : ''"
              @click="role = r"
            >
              {{ r === 'magang' ? '🎒 Magang' : '📋 Pembimbing' }}
            </button>
          </div>

          <form @submit.prevent="submit">
            <label class="field-label" for="nama">Nama / NIM</label>
            <input
              id="nama"
              v-model="nama"
              class="field"
              :placeholder="role === 'magang' ? '2110411032' : 'Ibu Sari'"
              autocomplete="username"
            />

            <label class="field-label mt-4 block" for="sandi">Kata sandi</label>
            <input
              id="sandi"
              v-model="password"
              class="field"
              type="password"
              placeholder="Bebas, ini mode demo"
              autocomplete="current-password"
            />

            <p v-if="error" class="text-sm font-bold text-[#1E1B18] bg-[#F3EAE0] border border-[#DFD1C2] rounded-2xl px-3.5 py-2 mt-3 mb-0">
              {{ error }}
            </p>

            <button class="btn btn-primary w-full mt-5 py-3.5" type="submit">
              Masuk sebagai {{ role === 'magang' ? 'Magang' : 'Pembimbing' }} →
            </button>
          </form>
        </div>

        <p class="text-xs text-[#6E6257] mt-5 mb-0 leading-relaxed">
          Mode demo: data disimpan di browser ini. Gunakan tombol "Reset demo" di dashboard untuk kembali ke data awal.
        </p>
      </div>

      <div class="flex flex-col justify-between gap-4 h-full">
        <div class="rounded-[28px] bg-[#FAF7F2] border-2 border-[#DFD1C2] shadow-[0_10px_26px_rgba(42,38,35,0.05)] p-7 sm:p-8 flex-1 flex flex-col justify-between">
          <div>
            <span class="chip chip-accent mb-3">⚡ MASUK KILAT</span>
            <h2 class="font-black text-2xl text-[#1E1B18] mt-0 mb-1.5">Langsung coba akun demo</h2>
            <p class="text-sm text-[#4A433C] mt-0 mb-5 leading-relaxed">
              Satu klik untuk langsung masuk ke ruang kerja sesuai peran yang kamu pilih.
            </p>

            <div class="space-y-3">
              <button
                v-for="acc in demoAccounts"
                :key="acc.role"
                type="button"
                class="w-full text-left rounded-[22px] bg-[#FFFFFF] border-2 border-[#DFD1C2] px-4 py-4 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8A6F57] hover:bg-[#FAF7F2] hover:shadow-[0_8px_18px_rgba(42,38,35,0.06)]"
                @click="go(acc.role)"
              >
                <div class="flex items-center gap-3.5">
                  <span class="grid place-items-center w-12 h-12 rounded-2xl bg-[#F3EAE0] border border-[#DFD1C2] text-2xl shrink-0">
                    {{ acc.emoji }}
                  </span>
                  <div class="min-w-0">
                    <span class="inline-block rounded-full bg-[#EFE6DC] px-2.5 py-0.5 text-[11px] font-bold text-[#3B332C] mb-1">
                      {{ acc.no }} · {{ acc.label }}
                    </span>
                    <p class="font-black text-sm text-[#1E1B18] m-0 truncate">{{ acc.name }}</p>
                  </div>
                  <span class="ml-auto grid place-items-center w-8 h-8 rounded-full bg-[#EFE6DC] text-sm font-black text-[#1E1B18] shrink-0">
                    →
                  </span>
                </div>
              </button>
            </div>
          </div>

          <div class="mt-6 pt-3 border-t border-[#EAE0D5]">
            <NuxtLink to="/" class="btn btn-sm btn-quiet w-full">← Kembali ke beranda</NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
