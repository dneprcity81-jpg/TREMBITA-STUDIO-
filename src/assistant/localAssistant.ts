type LangCode = 'ru' | 'uk' | 'pl' | 'en';

function detectPromptLanguage(prompt: string, fallbackLang?: string): LangCode {
  const lower = prompt.toLowerCase();
  // Ukrainian specific letters or common greetings/words
  if (/[іїєґ]/.test(lower) || /\b(привіт|дякую|будь ласка|акорди|доріжки|звук|гучність|зроби|додай)\b/.test(lower)) {
    return 'uk';
  }
  // Polish specific diacritics or words
  if (/[ąćęłńóśźż]/.test(lower) || /\b(cześć|dzień dobry|dzięki|proszę|utwór|ścieżki)\b/.test(lower)) {
    return 'pl';
  }
  // Russian Cyrillic
  if (/[а-яё]/.test(lower)) {
    return 'ru';
  }
  if (fallbackLang === 'ru' || fallbackLang === 'uk' || fallbackLang === 'pl' || fallbackLang === 'en') {
    return fallbackLang;
  }
  return 'en';
}

export function buildFallbackStudioResponse(
  prompt: string,
  studioState: any = {},
  preferredLang?: string
) {
  const currentBpm = Number(studioState?.bpm) || 120;
  const currentKey = studioState?.key || 'C';
  const stemsList = Array.isArray(studioState?.stems) ? studioState.stems : [];
  const chordsList = Array.isArray(studioState?.chords) ? studioState.chords : [];
  const lower = prompt.toLowerCase().trim();
  const lang = detectPromptLanguage(prompt, preferredLang);
  const actions: any[] = [];
  const messages: string[] = [];

  // 1. BPM / Tempo change (only when numbers or tempo change verbs are present)
  const bpmNumMatch =
    lower.match(/(\d{2,3})\s*(?:bpm|бпм|ударов|ударів)?/) &&
    (lower.includes('bpm') || lower.includes('бпм') || lower.includes('темп') || lower.includes('ускор') || lower.includes('прискор') || lower.includes('медлен') || lower.includes('повільн'))
      ? lower.match(/(\d{2,3})/)
      : null;
  if (bpmNumMatch) {
    const newBpm = Math.max(50, Math.min(220, parseInt(bpmNumMatch[1], 10)));
    actions.push({ type: 'bpm', value: newBpm });
    messages.push(
      lang === 'ru'
        ? `Установлен темп ${newBpm} BPM`
        : lang === 'pl'
        ? `Ustawiono tempo ${newBpm} BPM`
        : lang === 'en'
        ? `Tempo set to ${newBpm} BPM`
        : `Встановлено темп ${newBpm} BPM`
    );
  }

  // 2. Space & Audio FX Presets
  if (lower.includes('орган') || lower.includes('собор') || lower.includes('cathedral')) {
    actions.push({ type: 'audio_fx_preset', preset: 'cathedral' });
    messages.push(lang === 'ru' ? 'Активирован эффект «Органный зал / Собор»' : 'Активовано ефект «Органний зал / Собор»');
  } else if (lower.includes('концерт') || lower.includes('зал') || lower.includes('hall')) {
    actions.push({ type: 'audio_fx_preset', preset: 'concert_hall' });
    messages.push(lang === 'ru' ? 'Применено пространство «Концертный зал»' : 'Застосовано простір «Концертний зал»');
  } else if (lower.includes('кімнат') || lower.includes('комнат') || lower.includes('room')) {
    actions.push({ type: 'audio_fx_preset', preset: 'studio_room' });
    messages.push(lang === 'ru' ? 'Применена акустика «Студийная комната»' : 'Застосовано акустику «Студійна кімната»');
  } else if (lower.includes('ехо') || lower.includes('эхо') || lower.includes('echo') || lower.includes('ділей') || lower.includes('дилей') || lower.includes('delay')) {
    if (lower.includes('пінг') || lower.includes('пинг') || lower.includes('ping')) {
      actions.push({ type: 'audio_fx_preset', preset: 'ping_pong' });
      messages.push(lang === 'ru' ? 'Включено стерео Пинг-Понг эхо' : 'Увімкнено стерео Пінг-Понг ехо');
    } else if (lower.includes('слеп') || lower.includes('слэп') || lower.includes('slap')) {
      actions.push({ type: 'audio_fx_preset', preset: 'slapback' });
      messages.push(lang === 'ru' ? 'Включен винтажный слэпбэк-дилей' : 'Увімкнено вінтажний слепбек дилей');
    } else {
      actions.push({ type: 'audio_fx_preset', preset: 'tape_echo' });
      messages.push(lang === 'ru' ? 'Настроено теплое ленточное эхо (Tape Echo)' : 'Налаштовано тепле стрічкове ехо (Tape Echo)');
    }
  } else if (lower.includes('арен') || lower.includes('стадіон') || lower.includes('стадион') || lower.includes('arena')) {
    actions.push({ type: 'audio_fx_preset', preset: 'arena' });
    messages.push(lang === 'ru' ? 'Включен пресет «Стадион / Арена»' : 'Увімкнено пресет «Стадіон / Арена»');
  }

  // 3. Vocals
  if (lower.includes('вокал') || lower.includes('голос') || lower.includes('vocal') || lower.includes('wokal')) {
    if (lower.includes('бек') || lower.includes('бэк') || lower.includes('backing')) {
      actions.push({ type: 'stem_pan', stemType: 'backing_vocals', value: 0.45 });
      actions.push({ type: 'stem_reverb', stemType: 'backing_vocals', value: 0.48 });
      actions.push({ type: 'stem_delay', stemType: 'backing_vocals', value: 0.28 });
      messages.push(lang === 'ru' ? 'Бэк-вокалы расширены по панораме с пространственным дилеем' : 'Бек-вокали розширені по стереопанорамі з просторовим ділеєм');
    } else if (lower.includes('тише') || lower.includes('тихіш') || lower.includes('quieter') || lower.includes('убра') || lower.includes('зменш') || lower.includes('уменьш')) {
      actions.push({ type: 'stem_volume', stemType: 'lead_vocals', value: 0.65 });
      messages.push(lang === 'ru' ? 'Громкость вокала снижена до 65%' : 'Гучність вокалу зменшена до 65%');
    } else if (lower.includes('гучніш') || lower.includes('громч') || lower.includes('louder') || lower.includes('вперед') || lower.includes('подня') || lower.includes('выдви') || lower.includes('четк') || lower.includes('чітк')) {
      actions.push({ type: 'stem_volume', stemType: 'lead_vocals', value: 1.2 });
      actions.push({ type: 'stem_eq', stemType: 'lead_vocals', band: 'high', gain: 3.0 });
      messages.push(lang === 'ru' ? 'Вокал выведен вперед (120%, +3 dB Air)' : 'Вокал виведено на передній план (120%, +3 dB Air)');
    } else if (lower.includes('радіо') || lower.includes('радио') || lower.includes('telephone') || lower.includes('телефон')) {
      actions.push({ type: 'stem_eq', stemType: 'lead_vocals', band: 'low', gain: -10 });
      actions.push({ type: 'stem_eq', stemType: 'lead_vocals', band: 'mid', gain: 6.5 });
      actions.push({ type: 'stem_eq', stemType: 'lead_vocals', band: 'high', gain: -8 });
      actions.push({ type: 'stem_drive', stemType: 'lead_vocals', value: 0.35 });
      messages.push(lang === 'ru' ? 'Применен винтажный радио/телефонный фильтр для вокала' : 'Застосовано вінтажний телефонний/радіо фільтр для вокалу');
    } else if (!lower.includes('какой') && !lower.includes('який') && !lower.includes('как ')) {
      actions.push({ type: 'stem_eq', stemType: 'lead_vocals', band: 'low', gain: -2.5 });
      actions.push({ type: 'stem_eq', stemType: 'lead_vocals', band: 'mid', gain: 2.0 });
      actions.push({ type: 'stem_eq', stemType: 'lead_vocals', band: 'high', gain: 3.5 });
      actions.push({ type: 'stem_comp', stemType: 'lead_vocals', value: 0.55 });
      actions.push({ type: 'stem_reverb', stemType: 'lead_vocals', value: 0.32 });
      messages.push(lang === 'ru' ? 'Очищен низ вокала, добавлен воздух 10 кГц и мягкая компрессия' : 'Очищено низькі частоти вокалу, додано 10 кГц повітря та м’яку компресію');
    }
  }

  // 4. Drums & Kick/Snare
  if (lower.includes('барабан') || lower.includes('ударн') || lower.includes('drum') || lower.includes('бочк') || lower.includes('кік') || lower.includes('кик') || lower.includes('сне') || lower.includes('snare') || lower.includes('панч')) {
    actions.push({ type: 'stem_volume', stemType: 'drums', value: 1.12 });
    actions.push({ type: 'stem_eq', stemType: 'drums', band: 'low', gain: 3.2 });
    actions.push({ type: 'stem_eq', stemType: 'drums', band: 'high', gain: 2.2 });
    actions.push({ type: 'stem_comp', stemType: 'drums', value: 0.65 });
    if (lower.includes('lo-fi') || lower.includes('лофай') || lower.includes('драйв') || lower.includes('овердрайв')) {
      actions.push({ type: 'stem_drive', stemType: 'drums', value: 0.25 });
    }
    messages.push(lang === 'ru' ? 'Усилен панч ударных (+3.2 дБ низ, компрессия 65%)' : 'Оптимізовано панч ударних (+3.2 дБ низ, компресія 65%)');
  }

  // 5. Bass & 808
  if (lower.includes('бас') || lower.includes('bass') || lower.includes('808') || lower.includes('саб') || lower.includes('низк')) {
    actions.push({ type: 'stem_volume', stemType: 'bass', value: 1.15 });
    actions.push({ type: 'stem_eq', stemType: 'bass', band: 'low', gain: 4.5 });
    actions.push({ type: 'stem_comp', stemType: 'bass', value: 0.72 });
    actions.push({ type: 'stem_drive', stemType: 'bass', value: 0.18 });
    messages.push(lang === 'ru' ? 'Усилен саб-бас (+4.5 дБ) с плотной компрессией и сатурацией' : 'Посилено саб-бас (+4.5 дБ) із щільною компресією та теплою сатурацією');
  }

  // 6. Guitars, Keys, Synth
  if (lower.includes('гитар') || lower.includes('гітар') || lower.includes('guitar') || lower.includes('marshall') || lower.includes('амп')) {
    const model = lower.includes('mesa') ? 'mesa_boogie_rectifier' : lower.includes('vox') ? 'vox_ac30_top_boost' : lower.includes('fender') ? 'fender_super_reverb' : 'marshall_jcm2000';
    actions.push({ type: 'amp_model', model });
    actions.push({ type: 'stem_eq', stemType: 'guitar_electric', band: 'high', gain: 2.5 });
    actions.push({ type: 'stem_reverb', stemType: 'guitar_acoustic', value: 0.35 });
    messages.push(lang === 'ru' ? 'Подключен ламповый гитарный усилитель и раскрыты гармоники' : 'Підключено ламповий гітарний підсилювач та розкрито верхні гармоніки');
  }
  if (lower.includes('клавіш') || lower.includes('клавиш') || lower.includes('пиан') || lower.includes('піан') || lower.includes('rhodes') || lower.includes('синт') || lower.includes('synth') || lower.includes('пад') || lower.includes('пед') || lower.includes('пэд')) {
    actions.push({ type: 'stem_eq', stemType: 'piano', band: 'mid', gain: 2.0 });
    actions.push({ type: 'stem_reverb', stemType: 'piano', value: 0.35 });
    actions.push({ type: 'stem_delay', stemType: 'piano', value: 0.22 });
    actions.push({ type: 'stem_reverb', stemType: 'synth_fx', value: 0.5 });
    actions.push({ type: 'stem_pan', stemType: 'synth_fx', value: -0.35 });
    messages.push(lang === 'ru' ? 'Добавлена глубина клавишным (Rhodes/Piano) и расширены синтезаторные пэды' : 'Додано глибини клавішним (Rhodes/Piano) та розширено синтезаторні пэди');
  }

  // 7. Add Chords
  if ((lower.includes('аккорд') || lower.includes('акорд') || lower.includes('chord')) && (lower.includes('добав') || lower.includes('додай') || lower.includes('встав') || lower.includes('add') || lower.includes('постав'))) {
    const chordTokens = prompt.match(/\b([A-G][#b]?(?:maj7|min7|sus4|maj|min|m|7)?)\b/);
    const chord = chordTokens ? chordTokens[1] : 'Dm';
    actions.push({ type: 'add_chord', chord, bar: 4 });
    messages.push(lang === 'ru' ? `Добавлен аккорд ${chord} на таймлайн` : `Додано акорд ${chord} на таймлайн`);
  }

  // 8. Mastering Presets
  if (lower.includes('лент') || lower.includes('стрічк') || lower.includes('tape') || lower.includes('тепл')) {
    actions.push({ type: 'mastering_preset', preset: 'warm_tape' });
    messages.push(lang === 'ru' ? 'Активирован мастеринг «Warm Tape» (аналоговая теплота)' : 'Активовано мастеринг «Warm Tape» (аналогова теплота)');
  } else if (lower.includes('клуб') || lower.includes('club') || lower.includes('edm') || lower.includes('танц')) {
    actions.push({ type: 'mastering_preset', preset: 'club_edm' });
    messages.push(lang === 'ru' ? 'Активирован клубный мастеринг EDM (-0.2 dB ceiling)' : 'Активовано клубний мастеринг EDM (-0.2 dB ceiling)');
  } else if (lower.includes('трап') || lower.includes('trap') || lower.includes('хип') || lower.includes('хіп')) {
    actions.push({ type: 'mastering_preset', preset: 'hiphop_808' });
    messages.push(lang === 'ru' ? 'Активирован мастеринг «Hip-Hop 808»' : 'Активовано мастеринг «Hip-Hop 808»');
  } else if (lower.includes('стерео') || lower.includes('широк') || lower.includes('atmos') || lower.includes('wide') || lower.includes('130%') || lower.includes('140%')) {
    actions.push({ type: 'mastering_preset', preset: 'dolby_atmos_spread' });
    messages.push(lang === 'ru' ? 'Активировано расширение стереобазы (Atmos Spread)' : 'Активовано просторове розширення стереобази (Atmos Spread)');
  } else if (lower.includes('сбаланс') || lower.includes('збаланс') || lower.includes('мастер') || lower.includes('радіо-мікс') || lower.includes('радио-микс') || lower.includes('мікс')) {
    actions.push({ type: 'mastering_preset', preset: 'modern_pop' });
    messages.push(lang === 'ru' ? 'Сбалансирован мастеринг по стандарту Modern Pop Radio Mix' : 'Збалансовано мастеринг за стандартом Modern Pop Radio Mix');
  } else if (lower.includes('lo-fi') || lower.includes('ло-фай') || lower.includes('лофай')) {
    actions.push({ type: 'mastering_preset', preset: 'lofi_chill' });
    messages.push(lang === 'ru' ? 'Включен винтажный пресет Lo-Fi Chill' : 'Увімкнено вінтажний пресет Lo-Fi Chill');
  }

  // If concrete DSP/studio actions were matched, return them clearly
  if (actions.length > 0) {
    return {
      message: messages.join('. ') + '.',
      actions,
    };
  }

  // Otherwise: DO NOT fake DSP changes! Respond naturally to the actual user message
  const isGreeting = /^(привет|привіт|здравствуй|здравствуйте|здрасте|добрый|добрий|вітаю|хай|ку|здарова|салют|hi|hello|hey|yo|cześć|czesc|hej|siema)\b/i.test(lower);
  if (isGreeting) {
    return {
      message:
        lang === 'ru'
          ? `Привет! Я студийный ассистент TREMBITA. Сейчас в проекте ${currentBpm} BPM, тональность ${currentKey}, дорожек: ${stemsList.length || 8}. Напиши, что хочется сделать — например: «подними вокал», «добавь концертный зал», «сделай темп 110 BPM» или спроси любой вопрос о сведении.`
          : lang === 'pl'
          ? `Cześć! Jestem asystentem studyjnym TREMBITA. Aktualnie ${currentBpm} BPM, tonacja ${currentKey}. Napisz, co chciałbyś zmienić w miksie albo zadaj dowolne pytanie.`
          : lang === 'en'
          ? `Hi! I'm your TREMBITA Studio Assistant. Current session: ${currentBpm} BPM, key ${currentKey}, ${stemsList.length || 8} stems. Tell me what you'd like to adjust or ask anything about mixing!`
          : `Привіт! Я студійний асистент TREMBITA. Зараз у сесії ${currentBpm} BPM, тональність ${currentKey}, доріжок: ${stemsList.length || 8}. Напиши, що хочеш змінити у звучанні (наприклад: «підніми вокал», «темп 110 BPM», «додай концертний зал») або постав будь-яке запитання!`,
      actions: [],
    };
  }

  const isHelpOrIdentity = /(кто ты|хто ти|что ты умеешь|що ти вмієш|что можешь|що можеш|помоги|допоможи|help|como|what can you|как дела|як справи|jak się masz|how are you)/i.test(lower);
  if (isHelpOrIdentity) {
    return {
      message:
        lang === 'ru'
          ? 'Я звукорежиссер и ИИ-ассистент TREMBITA. Могу прямо в реальном времени менять громкость и панораму дорожек, настраивать эквалайзер и компрессию (вокал, бас, ударные, гитары, клавиши), включать реверб/дилей, менять BPM и мастеринг-пресеты, а также подсказывать по аранжировке. Что настроим?'
          : lang === 'en'
          ? 'I am the TREMBITA AI sound engineer. I can adjust stem volume/EQ/compression, toggle reverb & delay spaces, set BPM, add chords, switch guitar amps & mastering presets, or answer mixing questions. What would you like to try?'
          : 'Я звукорежисер та ШІ-асистент TREMBITA. Можу наживо керувати гучністю, еквалайзером і компресією стемів, вмикати реверб/ділей, змінювати BPM, додавати акорди та давати поради зі зведення. Що налаштуємо зараз?',
      actions: [],
    };
  }

  const isStatusQuery = /(какой темп|який темп|темп|bpm|тональн|ключ|аккорд|акорд|дорожк|доріжк|трек)/i.test(lower);
  if (isStatusQuery) {
    const chordSummary = chordsList.slice(0, 6).map((c: any) => c.chord).join(' → ') || 'C → G → Am → F';
    return {
      message:
        lang === 'ru'
          ? `Параметры текущей сессии: темп ${currentBpm} BPM, тональность ${currentKey}, дорожек: ${stemsList.length || 8}, последовательность аккордов: ${chordSummary}. Если нужно изменить что-то из этого — напиши точную команду.`
          : `Параметри поточної сесії: темп ${currentBpm} BPM, тональність ${currentKey}, доріжок: ${stemsList.length || 8}, послідовність акордів: ${chordSummary}. Якщо потрібно щось змінити — напиши точну команду.`,
      actions: [],
    };
  }

  const isThanks = /^(спасибо|спс|благодарю|дякую|дуже дякую|thanks|thank you|thx|dzięki|dziekuje|ок|окей|ok|понял|зрозумів|круто|супер|отлично|чудово)\b/i.test(lower);
  if (isThanks) {
    return {
      message:
        lang === 'ru'
          ? 'Пожалуйста! Если понадобятся еще правки по звуку или балансу — я на связи.'
          : lang === 'en'
          ? 'You are welcome! Let me know whenever you want more mix tweaks.'
          : 'Будь ласка! Якщо знадобляться ще налаштування звуку чи балансу — пиши.',
      actions: [],
    };
  }

  return {
    message:
      lang === 'ru'
        ? `Я прочитал сообщение («${prompt}»). Сейчас ничего в звуке не менял — если нужна конкретная настройка трека, напиши, например: «сделай вокал громче», «добавь бас», «включи зал» или «поставь 115 BPM».`
        : lang === 'pl'
        ? `Odebrałem wiadomość («${prompt}»). Nie zmieniałem jeszcze ustawień dźwięku — jeśli chcesz dostroić miks, napisz np. „podgłośnij wokal”, „dodaj bas” lub „ustaw 115 BPM”.`
        : lang === 'en'
        ? `I heard you («${prompt}»). No audio changes were applied — if you want me to adjust the mix, just ask things like "boost vocals", "add bass punch", or "set 115 BPM".`
        : `Я прочитав повідомлення («${prompt}»). Зараз параметри звуку не змінював — якщо потрібно щось налаштувати у треку, напиши конкретно, наприклад: «зроби вокал гучніше», «підсиль бас» або «темп 115 BPM».`,
    actions: [],
  };
}

