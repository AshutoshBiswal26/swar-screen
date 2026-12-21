export const languages = ["Hindi / Hinglish", "Indian English"] as const;

export function questions(role: string, city: string, hindi: boolean) {
  const driving = /\b(delivery|driver|rider|courier)\b/i.test(role);
  const retail = /\b(sales|cashier|retail)\b/i.test(role);
  const readiness = driving
    ? ["What vehicle can you use, and what driving licence do you hold, if any?",
       "Aap kaunsi gaadi chala sakte hain? Agar aapke paas driving licence hai, toh kaunsa?"]
    : retail
    ? ["How would you help a customer who is unhappy with a purchase?",
       "Agar koi customer kharidaari se khush nahi hai toh aap kaise madad karenge?"]
    : ["Which skills or tools would you use in this role?",
       "Is kaam ke liye aap kaunse skills ya tools istemaal karenge?"];
  return hindi ? [
    ["Anubhav", `Namaste! ${city} mein ${role} ke liye aapka kya anubhav hai? Agar yeh aapki pehli job hai toh woh bhi bata sakte hain.`],
    ["Taiyaari", readiness[1]],
    ["Joining", "Agar aap select hote hain toh kab se kaam shuru kar sakte hain?"],
  ] : [
    ["Experience", `What experience do you have for the ${role} role in ${city}? It's fine if this would be your first job.`],
    ["Role readiness", readiness[0]],
    ["Availability", "If selected, when could you start work?"],
  ];
}

export type Job = { role: string; city: string; hi: boolean };
export type Entry = { topic: string; question: string; answer: string };
export type Report = { name: string; language: string; entries: Entry[]; time: string };

export function followUp(role: string, i: number, answer: string, hi: boolean) {
  const t = (en: string, hindi: string) => hi ? hindi : en;
  const a = answer.trim().toLowerCase();
  if (!a || /^(skip|pass|prefer not to answer|छोड़ें)$/i.test(a)) return "";
  const brief = a.split(/\s+/).length < 6;
  if (i === 0) {
    if (/\b(first job|fresher|no (prior |work )?experience|pehli job|pehli naukri|never worked)\b|पहली (नौकरी|जॉब)|अनुभव नहीं/.test(a))
      return t("What have you learned outside work that could help you in this job?",
        "Kaam ke bahar aapne kya seekha hai jo is job mein madad karega?");
    if (!/\d|year|month|saal|mahine|साल|महीन/.test(a))
      return t("How long did you do that work?", "Aapne yeh kaam kitne samay tak kiya?");
    if (brief) return t("What was a typical task on your shift?", "Shift mein roz kaunsa kaam karte the?");
  }
  if (i === 1) {
    if (/\b(delivery|driver|rider|courier)\b/i.test(role)) {
      const vehicle = /bike|scooter|vehicle|car\b|cycle|truck|wheeler|gaadi|बाइक|गाड़ी|स्कूटर/.test(a);
      const licence = /licen[cs]e|लाइसेंस|लाइसन्स|\bdl\b/.test(a);
      if (!licence && !/neither|neither of them|दोनों नहीं/.test(a))
        return t("Do you hold a current driving licence? It’s fine to say no.", "Kya aapke paas valid driving licence hai? Nahi hai toh bhi bata sakte hain.");
      if (licence && !vehicle) return t("What vehicle, if any, is available to you?", "Aapke paas kaunsi gaadi uplabdh hai, agar koi hai?");
    } else if (brief) {
      return /\b(sales|cashier|retail)\b/i.test(role)
        ? t("What would you say to the customer first?", "Aap customer se sabse pehle kya kahenge?")
        : t("Could you give an example of using that skill?", "Is skill ka istemaal karne ka ek example denge?");
    }
  }
  if (i === 2 && !/\d|[०-९]|today|tomorrow|immediate|now|week|month|days?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\b(kal|aaj|abhi|din|hafte|turant)\b|आज|कल|तुरंत|दिन|हफ्त|महीन/.test(a))
    return /notice|नोटिस/.test(a)
      ? t("When does your notice period end?", "Aapka notice period kab khatam hoga?")
      : t("Can you give an approximate start date or a number of days?", "Koi andaazi tareekh ya kitne din baad shuru kar sakte hain?");
  return "";
}

export function transcript(job: Job, answers: string[], extras: string[]) {
  return questions(job.role, job.city, job.hi).flatMap(([topic, question], i) => {
    const answer = answers[i].trim();
    const follow = followUp(job.role, i, answer, job.hi);
    const rows = [{ topic, question, answer }];
    if (follow && extras[i]?.trim()) rows.push({ topic, question: follow, answer: extras[i].trim() });
    return rows;
  });
}
