<template>
  <section class="py-16">
    <div class="container mx-auto px-4">
      <h2 class="text-4xl md:text-5xl font-light mb-10 tracking-tight">Download</h2>
        <div class="max-w-4xl mx-auto space-y-6 text-lg mb-10">
          <p>
            Integrate Pigments colors into your setup or design workflow with these ready-to-use format options.
          </p>
          <p>
            Spot an error or cant find what you're looking for? Pigments is always open for contributing ports <a class="text-blue-600 dark:text-blue-500 hover:underline" href="https://github.com/lgienapp/pigments">on Github</a>!
          </p>
        </div>
      <div class="flex flex-wrap justify-center gap-0 mb-10 p-4">
        <a v-for="format in downloadFormats" 
           :key="format.id"
           :href="fullPath(format.filePath)" 
           :download="format.fileName"
           class="flex items-center gap-3 px-5 py-3 border-2 border-black m-2 transition-colors hover:bg-gray-100 cursor-pointer">
          <span class="font-mono">{{ format.name }}</span>
        </a>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import formats from '../downloads.json';

// Determine the base URL for file paths
const baseUrl = ref('');

onMounted(() => {
  // Set the base URL depending on environment
  baseUrl.value = window.location.href.includes('/pigments/') 
    ? '/pigments'   // Production at http://gien.app/pigments/
    : '';           // Local development
});

// Helper function to create the full path
const fullPath = (path) => {
  return `${baseUrl.value}${path}`;
};

// File download formats with relative paths
const downloadFormats = formats;
</script>
