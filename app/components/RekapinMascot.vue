<script setup lang="ts">
const props = withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })

const sizeClass = computed(() => ({
  sm: 'w-28 md:w-32',
  md: 'w-44 sm:w-52',
  lg: 'w-full max-w-[300px]',
})[props.size])
</script>

<template>
  <div class="mascot-float mascot-hover mx-auto select-none" :class="sizeClass">
    <div class="flex w-full justify-center">
      <svg
        viewBox="0 0 260 248"
        class="w-full h-auto overflow-visible"
        role="img"
        aria-label="Maskot kucing Rekapin! mengenakan jaket almamater sambil memegang laptop terbuka"
        xmlns="http://www.w3.org/2000/svg"
      >
        <!-- Soft base shadow -->
        <ellipse cx="130" cy="233" rx="74" ry="7" fill="#DFD1C2" opacity="0.65" />

        <!-- Curved cat tail peeking neatly from the right -->
        <path
          d="M178 198 C206 198 222 182 220 160 C219 150 212 145 206 149"
          fill="none"
          stroke="#2A2623"
          stroke-width="18"
          stroke-linecap="round"
        />
        <path
          d="M178 198 C206 198 222 182 220 160 C219 150 212 145 206 149"
          fill="none"
          stroke="#EADBC8"
          stroke-width="12"
          stroke-linecap="round"
        />
        <path
          d="M214 166 L225 164 M210 156 L221 153"
          fill="none"
          stroke="#CBB69D"
          stroke-width="3"
          stroke-linecap="round"
        />

        <!-- Tailored campus almamater jacket torso -->
        <path
          d="M74 178 C74 134 94 116 130 116 C166 116 186 134 186 178 L184 222 C184 227 172 230 130 230 C88 230 76 227 76 222 Z"
          fill="#3D352E"
          stroke="#2A2623"
          stroke-width="3"
          stroke-linejoin="round"
        />

        <!-- White collared shirt underneath -->
        <path
          d="M111 117 L130 156 L149 117 Z"
          fill="#FFFFFF"
          stroke="#2A2623"
          stroke-width="2.4"
          stroke-linejoin="round"
        />
        <path
          d="M111 117 L122 131 L130 123 L138 131 L149 117"
          fill="#FAF7F2"
          stroke="#2A2623"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M126 125 L134 125 L132.5 147 L130 154 L127.5 147 Z"
          fill="#7D634E"
          stroke="#2A2623"
          stroke-width="1.8"
          stroke-linejoin="round"
        />

        <!-- Crisp light-colored notched almamater lapels -->
        <path
          d="M111 117 L96 126 L104 137 L96 142 L120 162 L130 156 Z"
          fill="#EFE5D8"
          stroke="#2A2623"
          stroke-width="2.4"
          stroke-linejoin="round"
        />
        <path
          d="M149 117 L164 126 L156 137 L164 142 L140 162 L130 156 Z"
          fill="#EFE5D8"
          stroke="#2A2623"
          stroke-width="2.4"
          stroke-linejoin="round"
        />

        <!-- Chest pocket & campus crest emblem -->
        <path d="M150 156 H169" fill="none" stroke="#EFE5D8" stroke-width="2" stroke-linecap="round" />
        <path
          d="M154 140 H166 V148 C166 152.5 160 155 160 155 C160 155 154 152.5 154 148 Z"
          fill="#FAF7F2"
          stroke="#2A2623"
          stroke-width="1.8"
          stroke-linejoin="round"
        />
        <path d="M157 144 H163 M160 144 V151" fill="none" stroke="#8A6F57" stroke-width="1.8" stroke-linecap="round" />

        <!-- Pointed cat ears with soft warm light-brown inner ears -->
        <path
          d="M84 68 C79 47 83 28 91 26 C99 24 111 38 117 48 Z"
          fill="#F3E7D8"
          stroke="#2A2623"
          stroke-width="3"
          stroke-linejoin="round"
        />
        <path d="M90 58 C87 46 89 36 93 35 C98 34 105 42 108 49 Z" fill="#DEC9B0" />

        <path
          d="M176 68 C181 47 177 28 169 26 C161 24 149 38 143 48 Z"
          fill="#F3E7D8"
          stroke="#2A2623"
          stroke-width="3"
          stroke-linejoin="round"
        />
        <path d="M170 58 C173 46 171 36 167 35 C162 34 155 42 152 49 Z" fill="#DEC9B0" />

        <!-- Round friendly cat head -->
        <path
          d="M82 82 C82 54 102 41 130 41 C158 41 178 54 178 82 C178 106 158 119 130 119 C102 119 82 106 82 82 Z"
          fill="#F3E7D8"
          stroke="#2A2623"
          stroke-width="3"
        />

        <!-- Gentle tabby forehead stripes -->
        <path
          d="M122 45 V53 M130 44 V55 M138 45 V53"
          fill="none"
          stroke="#CBB59B"
          stroke-width="3"
          stroke-linecap="round"
        />

        <!-- Soft creamy muzzle -->
        <ellipse cx="130" cy="96" rx="20" ry="13" fill="#FAF7F2" />

        <!-- Expressive friendly eyes with white shine dots -->
        <ellipse cx="110" cy="80" rx="5.2" ry="6.2" fill="#1E1B18" />
        <circle cx="108.5" cy="77.8" r="2" fill="#FFFFFF" />
        <circle cx="112" cy="82.2" r="0.9" fill="#FFFFFF" />

        <ellipse cx="150" cy="80" rx="5.2" ry="6.2" fill="#1E1B18" />
        <circle cx="148.5" cy="77.8" r="2" fill="#FFFFFF" />
        <circle cx="152" cy="82.2" r="0.9" fill="#FFFFFF" />

        <!-- Subtle warm light-brown cheek accents -->
        <ellipse cx="95" cy="91" rx="6" ry="3.4" fill="#E3CEB6" opacity="0.85" />
        <ellipse cx="165" cy="91" rx="6" ry="3.4" fill="#E3CEB6" opacity="0.85" />

        <!-- Small nose and happy 'w' smile -->
        <path d="M126 90 Q130 88 134 90 L130 95 Z" fill="#2A2623" stroke="#2A2623" stroke-width="1" stroke-linejoin="round" />
        <path
          d="M130 95 V99 M130 99 C127.5 103 121.5 103.5 119 99.5 M130 99 C132.5 103 138.5 103.5 141 99.5"
          fill="none"
          stroke="#2A2623"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        <!-- Neat whiskers -->
        <path
          d="M88 86 L66 82 M87 93 L65 95 M172 86 L194 82 M173 93 L195 95"
          fill="none"
          stroke="#2A2623"
          stroke-width="2"
          stroke-linecap="round"
          opacity="0.85"
        />

        <!-- Almamater sleeves reaching forward to support the laptop -->
        <path
          d="M80 132 C62 145 55 170 62 194 C65 203 73 206 82 203 L87 186 C81 178 81 163 86 150"
          fill="#3D352E"
          stroke="#2A2623"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path d="M74 188 L85 186 L83 202 L72 202 Z" fill="#FAF7F2" stroke="#2A2623" stroke-width="2" stroke-linejoin="round" />

        <path
          d="M180 132 C198 145 205 170 198 194 C195 203 187 206 178 203 L173 186 C179 178 179 163 174 150"
          fill="#3D352E"
          stroke="#2A2623"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path d="M186 188 L175 186 L177 202 L188 202 Z" fill="#FAF7F2" stroke="#2A2623" stroke-width="2" stroke-linejoin="round" />

        <!-- Open sleek laptop held clearly in front -->
        <rect x="82" y="164" width="96" height="54" rx="10" fill="#FAF7F2" stroke="#2A2623" stroke-width="3" />
        <rect x="89" y="171" width="82" height="40" rx="6" fill="#FFFFFF" stroke="#E2D4C5" stroke-width="1.8" />
        <circle cx="130" cy="167.5" r="1.4" fill="#8A6F57" />
        <rect x="114" y="180" width="32" height="22" rx="11" fill="#F3EAE0" stroke="#DFD1C2" stroke-width="1.5" />
        <text
          x="130"
          y="195.5"
          text-anchor="middle"
          font-size="13.5"
          font-weight="900"
          font-family="Trebuchet MS, ui-rounded, system-ui, sans-serif"
          fill="#1E1B18"
        >
          R!
        </text>
        <path
          d="M72 218 H188 C191 218 194 221 194 224.5 C194 227.5 190 229 184 229 H76 C70 229 66 227.5 66 224.5 C66 221 69 218 72 218 Z"
          fill="#DFD1C2"
          stroke="#2A2623"
          stroke-width="2.6"
          stroke-linejoin="round"
        />
        <rect x="119" y="218" width="22" height="4" rx="2" fill="#8A6F57" />

        <!-- Both paws gripping the sides of the laptop -->
        <ellipse cx="83" cy="195" rx="11.5" ry="9" transform="rotate(-8 83 195)" fill="#F3E7D8" stroke="#2A2623" stroke-width="2.6" />
        <path d="M79 192 V199 M85 191.5 V199" fill="none" stroke="#2A2623" stroke-width="1.6" stroke-linecap="round" />

        <ellipse cx="177" cy="195" rx="11.5" ry="9" transform="rotate(8 177 195)" fill="#F3E7D8" stroke="#2A2623" stroke-width="2.6" />
        <path d="M175 191.5 V199 M181 192 V199" fill="none" stroke="#2A2623" stroke-width="1.6" stroke-linecap="round" />
      </svg>
    </div>
  </div>
</template>
