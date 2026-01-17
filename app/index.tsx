import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import dayjs from "dayjs";

import { getApp, getApps, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
} from "firebase/auth";
import {
  doc,
  getDoc,
  getFirestore,
  setDoc,
  updateDoc,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBtspYAJKYfrrOR3YkDcXPby3nKcvt-xVY",
  authDomain: "codingapp-c2e38.firebaseapp.com",
  projectId: "codingapp-c2e38",
  storageBucket: "codingapp-c2e38.appspot.com",
  messagingSenderId: "398253485033",
  appId: "1:398253485033:web:f758ab763cd82bed383978",
};

const app =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

const auth = getAuth(app);
const db = getFirestore(app);

const defaultQuestion = {
  title: "",
  description: "",
  difficulty: "",
  topic: [],
  solution: "",
};

export default function App() {
  const [user, setUser] = useState({ uid: "" });
  const [loading, setLoading] = useState(true);
  const [isSignup, setIsSignup] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [question, setQuestion] = useState(defaultQuestion);
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [streak, setStreak] = useState(0);

  const today = dayjs().format("YYYY-MM-DD");
  const cacheKey = `question-${today}`;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) setUser({ uid: u.uid });
      else setUser({ uid: "" });
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user.uid) return;

    const load = async () => {
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) {
        setQuestion(JSON.parse(cached));
      }

      const qRef = doc(db, "questions", today);
      const qSnap = await getDoc(qRef);

      if (qSnap.exists()) {
        const qData = qSnap.data() || defaultQuestion;
        setQuestion(qData);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(qData));
      }

      const uRef = doc(db, "users", user.uid);
      const uSnap = await getDoc(uRef);

      if (!uSnap.exists()) {
        await setDoc(uRef, { streak: 0, lastAttempt: "" });
        setStreak(0);
      } else {
        const uData = uSnap.data() || { streak: 0 };
        setStreak(uData.streak);
      }
    };

    load();
  }, [user.uid]);

  const handleAuth = async () => {
    if (!email || !password) return;

    if (isSignup) {
      await createUserWithEmailAndPassword(auth, email, password);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  };

  const submitAnswer = async () => {
    if (!answer.trim()) return;

    setSubmitted(true);

    const uRef = doc(db, "users", user.uid);
    const uSnap = await getDoc(uRef);

    const { streak: prevStreak, lastAttempt } =
      uSnap.data() || { streak: 0, lastAttempt: "" };

    let newStreak = 1;

    if (
      lastAttempt &&
      dayjs(lastAttempt)
        .add(1, "day")
        .isSame(dayjs(today), "day")
    ) {
      newStreak = prevStreak + 1;
    }

    await updateDoc(uRef, {
      streak: newStreak,
      lastAttempt: today,
    });

    setStreak(newStreak);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!user.uid) {
    return (
      <View style={styles.authContainer}>
        <Text style={styles.title}>
          {isSignup ? "Sign Up" : "Login"}
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity style={styles.submit} onPress={handleAuth}>
          <Text style={styles.submitText}>
            {isSignup ? "Create Account" : "Login"}
          </Text>
        </TouchableOpacity>

        <Text
          style={styles.switch}
          onPress={() => setIsSignup(!isSignup)}
        >
          {isSignup
            ? "Already have an account? Login"
            : "New here? Sign up"}
        </Text>
      </View>
    );
  }

  if (!question.title) {
    return (
      <View style={styles.center}>
        <Text>No question for today.</Text>
      </View>
    );
  }

  const { title, description, difficulty, topic, solution } = question;

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.date}>{today}</Text>

      <Text style={styles.title}>{title}</Text>

      <Text style={styles.meta}>
        {difficulty} · {topic.join(", ")}
      </Text>

      <Text style={styles.desc}>{description}</Text>

      {!submitted && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Write your approach / pseudo-code"
            multiline
            value={answer}
            onChangeText={setAnswer}
          />
          <TouchableOpacity style={styles.submit} onPress={submitAnswer}>
            <Text style={styles.submitText}>Submit Attempt</Text>
          </TouchableOpacity>
        </>
      )}

      {submitted && (
        <>
          <Text style={styles.solutionTitle}>Official Solution</Text>
          <Text style={styles.solution}>{solution}</Text>
        </>
      )}

      <View style={styles.footer}>
        <Text>🔥 Streak: {streak}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20 },
  authContainer: { flex: 1, justifyContent: "center", padding: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { fontSize: 22, fontWeight: "700", marginBottom: 10 },
  meta: { color: "#555", marginBottom: 10 },
  desc: { marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    padding: 12,
    borderRadius: 6,
    marginVertical: 8,
  },
  submit: {
    backgroundColor: "#000",
    padding: 12,
    borderRadius: 6,
    marginTop: 10,
  },
  submitText: { color: "#fff", textAlign: "center" },
  switch: { marginTop: 15, textAlign: "center", color: "#555" },
  solutionTitle: { fontSize: 18, fontWeight: "600", marginTop: 20 },
  solution: { marginTop: 8 },
  footer: { marginTop: 30, alignItems: "center" },
  date: { color: "#888", marginBottom: 8 },
});
