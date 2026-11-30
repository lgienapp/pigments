<template>
  <div class="font-light text-black bg-white">
    <Header />
    <hr class="section-divider" />
    <Introduction />
    <hr class="section-divider" />
    <PrimaryColors />
    <hr class="section-divider" />
    <ColorHues />
    <hr class="section-divider" />
    <TryItOut />
    <hr class="section-divider" />
    <ColorblindSimulation />
    <hr class="section-divider" />
    <Downloads />
    <hr class="section-divider" />
    <Footer />
    <Notification :message="notificationMessage" :visible="showNotification" @close="showNotification = false" />
  </div>
</template>

<script setup>
import { ref, provide } from 'vue';
import Header from './components/Header.vue';
import Introduction from './components/Introduction.vue';
import PrimaryColors from './components/PrimaryColors.vue';
import ColorHues from './components/ColorHues.vue';
import TryItOut from './components/TryItOut.vue';
import ColorblindSimulation from './components/ColorblindSimulation.vue';
import Downloads from './components/Downloads.vue';
import Footer from './components/Footer.vue';
import Notification from './components/Notification.vue';
import palette from '../palette.json';

// Color palette data
const colorPalette = Object.fromEntries(
  Object.entries(palette.hues).map(([key, { name, base, description, steps }]) => [key, { name, base, description, hues: steps }])
);

// Notification system
const showNotification = ref(false);
const notificationMessage = ref('');

// Function to copy color to clipboard
const copyToClipboard = (text) => {
  navigator.clipboard.writeText(text).then(() => {
    notificationMessage.value = `Color ${text} copied to clipboard!`;
    showNotification.value = true;
    
    // Hide notification after 2 seconds
    setTimeout(() => {
      showNotification.value = false;
    }, 2000);
  }).catch(err => {
    console.error('Could not copy text: ', err);
  });
};

// Provide these values to all components
provide('colorPalette', colorPalette);
provide('copyToClipboard', copyToClipboard);
</script>