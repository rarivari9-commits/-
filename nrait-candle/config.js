// Поменяйте ссылки и данные здесь. Папка dist переносится на GitHub Pages целиком.
export const CONFIG = {
  images: {
    card: './assets/nrait-card.png',
    cardBack: './assets/inscryption-card-back.png',
    gallery: [
      {src: './assets/nrait-appearance.jpg', alt: 'Нрайт смеётся среди золотой травы', position: '45% 0%', zoom: 1.34},
      {src: './assets/nrait-photo-02.jpg', alt: 'Нрайт среди огненных крыльев', position: '50% 50%', zoom: 1, aspect: 1.42},
      {src: './assets/nrait-photo-03.jpg', alt: 'Нрайт в освещённом дверном проёме', position: '50% 0%', zoom: 1, aspect: 0.82},
    ],
  },
  audio: {
    // Без ссылок работают встроенные звуки. Свои аудиофайлы требуют CORS.
    ambience: '', candle: '', extinguish: '', fly: '', impact: '',
    paper: './assets/audio/inscryption/paper_1.wav',
    caseOpen: '', caseClose: '', ignite: '', albumOpen: '', albumClose: '',
    lightTouch: './assets/audio/inscryption/cardquick3.wav',
    bookOpen: './assets/audio/inscryption/rulebook_enter.wav',
    bookClose: './assets/audio/inscryption/paper_1.wav',
    page: './assets/audio/inscryption/paper_1.wav',
    archive: './assets/audio/inscryption/rulebook_rapid_pageturning.wav',
    cardLaugh: './assets/audio/inscryption/grimora_laugh.wav', volume: 0.68,
  },
  // Присланный MP3 хранится вместе с сайтом; музыка начинается после нажатия на иглу.
  music: {src: './assets/music/deathcard-cabin.m4a', volume: 0.22, startAt: 12},
  timings: {smoke: 0.85, flight: 1.45, settle: 0.48, paperDelay: 0.62},
  character: {
    name: 'Нрайт', fullName: 'Нрайт Ксалотль / Чайный кузнец',
    people: 'Человек', gender: 'Женский', age: '30 лет', apparentAge: 'Выглядит на 20',
  },
};
