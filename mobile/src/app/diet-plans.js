import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Card, Label, Page, ScreenHeader, StatusPill } from '../components/UI';
import { useNotifications } from '../components/NotificationProvider';
import { useTheme } from '../theme/ThemeContext';
import {
  assignDietPlan,
  createDietPlan,
  createTrainingSession,
  fetchDashboard,
  fetchModule,
  publishDietPlan,
  submitDietPlan,
  updateDietPlan,
  submitTrainingPlan,
  publishTrainingPlan,
  assignTrainingPlan,
  updateTrainingSession,
} from '../services/api';

const DIET_CATEGORIES = [
  ['training_day', 'Training Day'],
  ['competition_day', 'Competition Day'],
  ['recovery_day', 'Recovery Day'],
  ['weekly_nutrition', 'Weekly Nutrition Plan'],
  ['general_nutrition', 'General Nutrition Plan'],
];

const TRAINING_CATEGORIES = [
  ['regular', 'Regular Training'],
  ['strength', 'Strength Training'],
  ['skill', 'Skill Development'],
  ['competition', 'Competition Preparation'],
  ['recovery', 'Recovery Session'],
  ['fitness', 'Fitness & Conditioning'],
];

const emptyFood = () => ({ name: '', quantity: '', unit: 'g', calories: '', protein: '', carbohydrates: '', fat: '', fibre: '', incomplete: false });
const emptyMeal = () => ({ name: '', time: '', foods: [emptyFood()], notes: '' });

function numberValue(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function DietPlansWorkspace() {
  const { colors } = useTheme();
  const notify = useNotifications();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [batches, setBatches] = useState([]);
  const [dietPlans, setDietPlans] = useState([]);
  const [trainingPlans, setTrainingPlans] = useState([]);
  const [foodItems, setFoodItems] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [editingDietId, setEditingDietId] = useState(null);
  const [editingTrainingId, setEditingTrainingId] = useState(null);
  const [batchId, setBatchId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [dietCategory, setDietCategory] = useState('training_day');
  const [dietTitle, setDietTitle] = useState('');
  const [dietDescription, setDietDescription] = useState('');
  const [positionName, setPositionName] = useState('');
  const [dietaryPreference, setDietaryPreference] = useState('');
  const [allergies, setAllergies] = useState('');
  const [restrictions, setRestrictions] = useState('');
  const [meals, setMeals] = useState([emptyMeal()]);
  const [hydration, setHydration] = useState('');
  const [coachInstructions, setCoachInstructions] = useState('');
  const [scheduleFields, setScheduleFields] = useState({});
  const [trainingCategory, setTrainingCategory] = useState('regular');
  const [trainingTitle, setTrainingTitle] = useState('');
  const [trainingObjective, setTrainingObjective] = useState('');
  const [trainingStart, setTrainingStart] = useState('');
  const [trainingEnd, setTrainingEnd] = useState('');
  const [trainingSessions, setTrainingSessions] = useState([{ day: 'Monday', name: '', duration: '', sets: '', repetitions: '', rest: '', rpe: '', instructions: '' }]);

  const load = useCallback(async (isActive = () => true) => {
    setLoading(true);
    try {
      const [dashboardPayload, dietPayload, trainingPayload, foodPayload, exercisePayload] = await Promise.all([
        fetchDashboard(),
        fetchModule('/api/v1/diet-plans'),
        fetchModule('/api/v1/coach/training'),
        fetchModule('/api/v1/plan-library/foods'),
        fetchModule('/api/v1/plan-library/exercises'),
      ]);
      if (!isActive()) return;
      const dashboard = dashboardPayload?.data || dashboardPayload;
      const nextBatches = Array.isArray(dashboard?.batches) ? dashboard.batches : [];
      setBatches(nextBatches);
      setBatchId((current) => current || String(nextBatches[0]?.id || ''));
      setDietPlans(Array.isArray(dietPayload?.data) ? dietPayload.data : []);
      setTrainingPlans(Array.isArray(trainingPayload?.data) ? trainingPayload.data : []);
      setFoodItems(Array.isArray(foodPayload?.data) ? foodPayload.data : []);
      setExercises(Array.isArray(exercisePayload?.data) ? exercisePayload.data : []);
    } catch (error) {
      if (isActive()) notify(error.message || 'Could not load the Diet Plans workspace.', 'error');
    } finally {
      if (isActive()) setLoading(false);
    }
  }, [notify]);

  useFocusEffect(useCallback(() => {
    let active = true;
    load(() => active);
    return () => { active = false; };
  }, [load]));

  const selectedBatch = batches.find((batch) => String(batch.id) === batchId);
  const students = selectedBatch?.students || [];

  const nutritionTotals = useMemo(() => meals.reduce((totals, meal) => {
    meal.foods.forEach((food) => {
      totals.calories += numberValue(food.calories);
      totals.protein += numberValue(food.protein);
      totals.carbohydrates += numberValue(food.carbohydrates);
      totals.fat += numberValue(food.fat);
      totals.fibre += numberValue(food.fibre);
    });
    return totals;
  }, { calories: 0, protein: 0, carbohydrates: 0, fat: 0, fibre: 0 }), [meals]);

  const updateMeal = (mealIndex, field, value) => {
    setMeals((current) => current.map((meal, index) => index === mealIndex ? { ...meal, [field]: value } : meal));
  };
  const updateFood = (mealIndex, foodIndex, field, value) => {
    setMeals((current) => current.map((meal, index) => index === mealIndex
      ? { ...meal, foods: meal.foods.map((food, itemIndex) => itemIndex === foodIndex ? { ...food, [field]: value } : food) }
      : meal));
  };

  const saveDiet = async () => {
    if (!batchId || !dietTitle.trim() || !dietDescription.trim()) {
      notify('Select a batch and enter a plan title and description.', 'error');
      return;
    }
    setSaving(true);
    try {
      const plan = {
        batch_id: Number(batchId),
        ...(studentId ? { student_id: Number(studentId) } : {}),
        category: dietCategory,
        title: dietTitle.trim(),
        description: dietDescription.trim(),
        position_name: positionName.trim() || null,
        athlete_preferences: {
          dietary_preference: dietaryPreference,
          allergies: allergies,
          restrictions: restrictions,
        },
        plan_status: 'draft',
        plan_data: {
          category: dietCategory,
          meals,
          hydration,
          coach_instructions: coachInstructions,
          schedule_fields: scheduleFields,
        },
      };
      const result = editingDietId
        ? await updateDietPlan(editingDietId, plan)
        : await createDietPlan(plan);
      const saved = result?.data || result;
      setEditingDietId(saved?.id || editingDietId);
      notify(editingDietId ? 'Diet plan updated.' : 'Diet draft saved.', 'success');
      await load();
    } catch (error) {
      notify(error.message || 'Could not save the diet plan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const editDiet = (plan) => {
    setEditingDietId(plan.id);
    setBatchId(String(plan.batch_id || ''));
    setStudentId(String(plan.student_id || ''));
    setDietCategory(plan.category || 'training_day');
    setDietTitle(plan.title || '');
    setDietDescription(plan.description || '');
    setPositionName(plan.position_name || '');
    setDietaryPreference(plan.athlete_preferences?.dietary_preference || '');
    setAllergies(plan.athlete_preferences?.allergies || '');
    setRestrictions(plan.athlete_preferences?.restrictions || '');
    setMeals(plan.plan_data?.meals?.length ? plan.plan_data.meals : [emptyMeal()]);
    setHydration(plan.plan_data?.hydration || '');
    setCoachInstructions(plan.plan_data?.coach_instructions || '');
    setScheduleFields(plan.plan_data?.schedule_fields || {});
    setTab('diet-builder');
  };

  const submitDiet = async (planId) => {
    try {
      await submitDietPlan(planId);
      notify('Plan submitted for review.', 'success');
      await load();
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const publishDiet = async (planId) => {
    try {
      await publishDietPlan(planId);
      notify('Plan published.', 'success');
      await load();
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const assignDiet = async (plan) => {
    const studentIds = plan.student_id
      ? [Number(plan.student_id)]
      : (batches.find((batch) => String(batch.id) === String(plan.batch_id))?.students || []).map((student) => Number(student.id));
    if (!studentIds.length) {
      notify('This plan has no assigned athletes.', 'error');
      return;
    }
    try {
      await assignDietPlan(plan.id, studentIds);
      notify('Plan assigned to athletes.', 'success');
      await load();
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const saveTraining = async () => {
    if (!batchId || !trainingTitle.trim() || !trainingStart.trim()) {
      notify('Select a batch and enter a title and start date.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        branch_id: Number(selectedBatch?.branch_id),
        sport_id: Number(selectedBatch?.sport_id),
        course_id: Number(selectedBatch?.course_id),
        batch_id: Number(batchId),
        ...(studentId ? { student_id: Number(studentId) } : {}),
        plan_category: trainingCategory,
        plan_status: 'draft',
        plan_data: { sessions: trainingSessions },
        start_date: trainingStart,
        end_date: trainingEnd || null,
        title: trainingTitle.trim(),
        objective: trainingObjective,
        weekday: 'Monday',
        starts_at: trainingStart,
        ends_at: trainingEnd || null,
        venue: selectedBatch?.branch?.name || null,
      };
      const result = editingTrainingId
        ? await updateTrainingSession(editingTrainingId, payload)
        : await createTrainingSession(payload);
      setEditingTrainingId(result?.data?.id || editingTrainingId);
      notify(editingTrainingId ? 'Training plan updated.' : 'Training plan saved.', 'success');
      await load();
    } catch (error) {
      notify(error.message || 'Could not save the training plan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitTraining = async (planId) => {
    try {
      await submitTrainingPlan(planId);
      notify('Training plan submitted for review.', 'success');
      await load();
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const publishTraining = async (planId) => {
    try {
      await publishTrainingPlan(planId);
      notify('Training plan published.', 'success');
      await load();
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const assignTraining = async (plan) => {
    const studentIds = plan.student_id
      ? [Number(plan.student_id)]
      : (batches.find((batch) => String(batch.id) === String(plan.batch_id))?.students || []).map((student) => Number(student.id));
    if (!studentIds.length) {
      notify('This plan has no assigned athletes.', 'error');
      return;
    }
    try {
      await assignTrainingPlan(plan.id, studentIds);
      notify('Training plan assigned to athletes.', 'success');
      await load();
    } catch (error) {
      notify(error.message, 'error');
    }
  };

  const tabs = [
    ['overview', 'Overview'],
    ['diet-builder', 'Diet Builder'],
    ['diet-plans', 'Diet Plans'],
    ['training-builder', 'Training Builder'],
    ['training-plans', 'Training Plans'],
    ['libraries', 'Libraries'],
  ];

  return (
    <Page>
      <ScreenHeader
        eyebrow="COACH WORKSPACE"
        title="Diet Plans"
        subtitle="Unified diet, training, nutrition and progress planning."
      />
      <View style={styles.tabs}>
        {tabs.map(([value, label]) => (
          <Pressable key={value} onPress={() => setTab(value)} accessibilityRole="button" style={[styles.tab, { backgroundColor: tab === value ? colors.accent : colors.surface, borderColor: tab === value ? colors.accent : colors.border }]}>
            <Text style={{ color: tab === value ? colors.accentText : colors.textMuted, fontSize: 9, fontWeight: '900' }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? <ActivityIndicator color={colors.accent} style={styles.loader} /> : null}

      {tab === 'overview' ? (
        <View style={styles.stack}>
          <Card style={styles.summaryCard}>
            <Label>WORKSPACE SUMMARY</Label>
            <Text style={[styles.summaryTitle, { color: colors.text }]}>{dietPlans.length} diet plans · {trainingPlans.length} training plans</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>Create drafts, submit for review, publish approved plans and assign them to athletes.</Text>
          </Card>
          <View style={styles.quickActions}>
            <Pressable onPress={() => setTab('diet-builder')} style={[styles.action, { backgroundColor: colors.accent }]}><Text style={{ color: colors.accentText, fontWeight: '900', fontSize: 10 }}>NEW DIET PLAN</Text></Pressable>
            <Pressable onPress={() => setTab('training-builder')} style={[styles.action, { backgroundColor: colors.surfaceRaised }]}><Text style={{ color: colors.cyan, fontWeight: '900', fontSize: 10 }}>NEW TRAINING PLAN</Text></Pressable>
          </View>
        </View>
      ) : null}

      {(tab === 'diet-builder' || tab === 'training-builder') ? (
        <Card style={styles.form}>
          <Label>{tab === 'diet-builder' ? 'PLAN CATEGORY' : 'TRAINING CATEGORY'}</Label>
          <View style={styles.chips}>
            {(tab === 'diet-builder' ? DIET_CATEGORIES : TRAINING_CATEGORIES).map(([value, label]) => (
              <Pressable key={value} onPress={() => tab === 'diet-builder' ? setDietCategory(value) : setTrainingCategory(value)} style={[styles.chip, { backgroundColor: (tab === 'diet-builder' ? dietCategory : trainingCategory) === value ? colors.accent : colors.surfaceRaised, borderColor: (tab === 'diet-builder' ? dietCategory : trainingCategory) === value ? colors.accent : colors.border }]}>
                <Text style={{ color: (tab === 'diet-builder' ? dietCategory : trainingCategory) === value ? colors.accentText : colors.text, fontSize: 9, fontWeight: '800' }}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <Label>ASSIGNED BATCH</Label>
          <View style={styles.chips}>
            {batches.map((batch) => (
              <Pressable key={batch.id} onPress={() => { setBatchId(String(batch.id)); setStudentId(''); }} style={[styles.chip, { backgroundColor: batchId === String(batch.id) ? colors.surfaceRaised : colors.surface, borderColor: batchId === String(batch.id) ? colors.cyan : colors.border }]}>
                <Text style={{ color: batchId === String(batch.id) ? colors.cyan : colors.text, fontSize: 9, fontWeight: '800' }}>{batch.name}</Text>
              </Pressable>
            ))}
          </View>

          {tab === 'diet-builder' ? (
            <>
              <Label>ATHLETE</Label>
              <View style={styles.chips}>
                <Pressable onPress={() => setStudentId('')} style={[styles.chip, { borderColor: !studentId ? colors.cyan : colors.border, backgroundColor: colors.surfaceRaised }]}><Text style={{ color: !studentId ? colors.cyan : colors.text, fontSize: 9, fontWeight: '800' }}>ENTIRE BATCH</Text></Pressable>
                {students.map((student) => (
                  <Pressable key={student.id} onPress={() => setStudentId(String(student.id))} style={[styles.chip, { borderColor: studentId === String(student.id) ? colors.cyan : colors.border, backgroundColor: colors.surfaceRaised }]}><Text style={{ color: studentId === String(student.id) ? colors.cyan : colors.text, fontSize: 9, fontWeight: '800' }}>{student.name}</Text></Pressable>
                ))}
              </View>
              <TextInput value={dietTitle} onChangeText={setDietTitle} placeholder="Plan title" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={dietDescription} onChangeText={setDietDescription} placeholder="Plan description" placeholderTextColor={colors.textMuted} multiline style={[styles.input, styles.multiline, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={positionName} onChangeText={setPositionName} placeholder="Position / event" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={dietaryPreference} onChangeText={setDietaryPreference} placeholder="Dietary preference" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={allergies} onChangeText={setAllergies} placeholder="Allergies" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={restrictions} onChangeText={setRestrictions} placeholder="Food restrictions" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />

              {dietCategory === 'weekly_nutrition' ? (
                <Text style={[styles.body, { color: colors.warningText }]}>Enter meals below. Each meal row can represent a day or a scheduled meal.</Text>
              ) : null}
              {meals.map((meal, mealIndex) => (
                <View key={mealIndex} style={[styles.meal, { borderColor: colors.border }]}>
                  <View style={styles.rowBetween}>
                    <Label>{`MEAL ${mealIndex + 1}`}</Label>
                    {meals.length > 1 ? <Pressable onPress={() => setMeals((current) => current.filter((_, index) => index !== mealIndex))}><Text style={{ color: colors.dangerText, fontSize: 10, fontWeight: '800' }}>REMOVE MEAL</Text></Pressable> : null}
                  </View>
                  <View style={styles.row}>
                    <TextInput value={meal.name} onChangeText={(value) => updateMeal(mealIndex, 'name', value)} placeholder="Meal name" placeholderTextColor={colors.textMuted} style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]} />
                    <TextInput value={meal.time} onChangeText={(value) => updateMeal(mealIndex, 'time', value)} placeholder="Time" placeholderTextColor={colors.textMuted} style={[styles.input, styles.time, { color: colors.text, borderColor: colors.border }]} />
                  </View>
                  {meal.foods.map((food, foodIndex) => (
                    <View key={foodIndex} style={[styles.foodRow, { borderColor: colors.border }]}>
                      <TextInput value={food.name} onChangeText={(value) => updateFood(mealIndex, foodIndex, 'name', value)} placeholder="Food name" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
                      <View style={styles.row}>
                        <TextInput value={food.quantity} onChangeText={(value) => updateFood(mealIndex, foodIndex, 'quantity', value)} placeholder="Qty" keyboardType="decimal-pad" placeholderTextColor={colors.textMuted} style={[styles.input, styles.quantity, { color: colors.text, borderColor: colors.border }]} />
                        <TextInput value={food.unit} onChangeText={(value) => updateFood(mealIndex, foodIndex, 'unit', value)} placeholder="Unit" placeholderTextColor={colors.textMuted} style={[styles.input, styles.quantity, { color: colors.text, borderColor: colors.border }]} />
                        <TextInput value={food.calories} onChangeText={(value) => updateFood(mealIndex, foodIndex, 'calories', value)} placeholder="kcal" keyboardType="decimal-pad" placeholderTextColor={colors.textMuted} style={[styles.input, styles.quantity, { color: colors.text, borderColor: colors.border }]} />
                      </View>
                      <View style={styles.row}>
                        {['protein', 'carbohydrates', 'fat', 'fibre'].map((field) => (
                          <TextInput key={field} value={food[field]} onChangeText={(value) => updateFood(mealIndex, foodIndex, field, value)} placeholder={field.slice(0, 4)} keyboardType="decimal-pad" placeholderTextColor={colors.textMuted} style={[styles.input, styles.quantity, { color: colors.text, borderColor: colors.border }]} />
                        ))}
                      </View>
                      {meal.foods.length > 1 ? <Pressable onPress={() => setMeals((current) => current.map((item, index) => index === mealIndex ? { ...item, foods: item.foods.filter((_, index) => index !== foodIndex) } : item))}><Text style={{ color: colors.dangerText, fontSize: 10, fontWeight: '800', paddingVertical: 6 }}>REMOVE FOOD</Text></Pressable> : null}
                    </View>
                  ))}
                  <Pressable onPress={() => setMeals((current) => current.map((item, index) => index === mealIndex ? { ...item, foods: [...item.foods, emptyFood()] } : item))}><Text style={{ color: colors.cyan, fontSize: 9, fontWeight: '900', paddingVertical: 8 }}>+ ADD FOOD</Text></Pressable>
                </View>
              ))}
              <Pressable onPress={() => setMeals((current) => [...current, emptyMeal()])}><Text style={{ color: colors.cyan, fontSize: 9, fontWeight: '900', paddingVertical: 8 }}>+ ADD MEAL</Text></Pressable>
              <TextInput value={hydration} onChangeText={setHydration} placeholder="Hydration guidance" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={coachInstructions} onChangeText={setCoachInstructions} placeholder="Coach instructions" placeholderTextColor={colors.textMuted} multiline style={[styles.input, styles.multiline, { color: colors.text, borderColor: colors.border }]} />

              <Card style={styles.preview}>
                <Label color={colors.accent}>LIVE PLAN PREVIEW</Label>
                <Text style={[styles.previewTitle, { color: colors.text }]}>{dietTitle || 'Untitled diet plan'}</Text>
                <Text style={[styles.body, { color: colors.textMuted }]}>Category: {DIET_CATEGORIES.find(([value]) => value === dietCategory)?.[1]}</Text>
                {meals.map((meal, index) => (
                  <Text key={index} style={[styles.body, { color: colors.text }]}>{meal.name || `Meal ${index + 1}`}{meal.time ? ` · ${meal.time}` : ''} — {meal.foods.filter((food) => food.name).map((food) => food.name).join(', ') || 'No foods selected'}</Text>
                ))}
                <Text style={[styles.body, { color: colors.cyan }]}>Totals: {nutritionTotals.calories.toFixed(1)} kcal · P {nutritionTotals.protein.toFixed(1)}g · C {nutritionTotals.carbohydrates.toFixed(1)}g · F {nutritionTotals.fat.toFixed(1)}g · Fibre {nutritionTotals.fibre.toFixed(1)}g</Text>
              </Card>
              <Pressable onPress={saveDiet} disabled={saving} style={[styles.save, { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 }]}>
                <Text style={{ color: colors.accentText, fontWeight: '900', fontSize: 10 }}>{saving ? 'SAVING…' : editingDietId ? 'UPDATE DRAFT' : 'SAVE DRAFT'}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <TextInput value={trainingTitle} onChangeText={setTrainingTitle} placeholder="Training plan title" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={trainingObjective} onChangeText={setTrainingObjective} placeholder="Training objective" placeholderTextColor={colors.textMuted} multiline style={[styles.input, styles.multiline, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={trainingStart} onChangeText={setTrainingStart} placeholder="Start date YYYY-MM-DD" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <TextInput value={trainingEnd} onChangeText={setTrainingEnd} placeholder="End date YYYY-MM-DD" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              {trainingSessions.map((session, index) => (
                <View key={index} style={[styles.meal, { borderColor: colors.border }]}>
                  <Label>{`SESSION ${index + 1}`}</Label>
                  <View style={styles.row}>
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
                      <Pressable key={day} onPress={() => setTrainingSessions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, day } : item))} style={[styles.dayChip, { borderColor: session.day === day ? colors.cyan : colors.border }]}>
                        <Text style={{ color: session.day === day ? colors.cyan : colors.textMuted, fontSize: 8, fontWeight: '800' }}>{day.slice(0, 3)}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {[
                    ['name', 'Exercise'],
                    ['duration', 'Duration (min)'],
                    ['sets', 'Sets'],
                    ['repetitions', 'Repetitions'],
                    ['rest', 'Rest (sec)'],
                    ['rpe', 'RPE'],
                    ['instructions', 'Instructions'],
                  ].map(([field, placeholder]) => (
                    <TextInput
                      key={field}
                      value={session[field]}
                      onChangeText={(value) => setTrainingSessions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item))}
                      placeholder={placeholder}
                      placeholderTextColor={colors.textMuted}
                      keyboardType={['duration', 'sets', 'repetitions', 'rest', 'rpe'].includes(field) ? 'decimal-pad' : 'default'}
                      style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                    />
                  ))}
                  {trainingSessions.length > 1 ? <Pressable onPress={() => setTrainingSessions((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Text style={{ color: colors.dangerText, fontSize: 10, fontWeight: '800' }}>REMOVE SESSION</Text></Pressable> : null}
                </View>
              ))}
              <Pressable onPress={() => setTrainingSessions((current) => [...current, { day: 'Monday', name: '', duration: '', sets: '', repetitions: '', rest: '', rpe: '', instructions: '' }])}><Text style={{ color: colors.cyan, fontSize: 9, fontWeight: '900', paddingVertical: 8 }}>+ ADD SESSION</Text></Pressable>
              <Pressable onPress={saveTraining} disabled={saving} style={[styles.save, { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 }]}>
                <Text style={{ color: colors.accentText, fontWeight: '900', fontSize: 10 }}>{saving ? 'SAVING…' : editingTrainingId ? 'UPDATE TRAINING PLAN' : 'SAVE TRAINING PLAN'}</Text>
              </Pressable>
            </>
          )}
        </Card>
      ) : null}

      {tab === 'diet-plans' ? (
        <View style={styles.stack}>
          {dietPlans.map((plan) => (
            <Card key={plan.id} style={styles.listCard}>
              <View style={styles.rowBetween}>
                <Text style={[styles.listTitle, { color: colors.text }]}>{plan.title}</Text>
                <StatusPill label={plan.plan_status || 'draft'} tone={plan.plan_status === 'rejected' ? 'danger' : plan.plan_status === 'approved' || plan.plan_status === 'assigned' ? 'success' : 'cyan'} />
              </View>
              <Text style={[styles.body, { color: colors.textMuted }]}>{plan.category?.replaceAll('_', ' ')} · {plan.student_name || plan.batch_name || 'Batch plan'} · v{plan.version || 1}</Text>
              {plan.review_comments ? <Text style={[styles.body, { color: colors.warningText }]}>Review: {plan.review_comments}</Text> : null}
              <View style={styles.row}>
                <Pressable onPress={() => editDiet(plan)} style={[styles.smallAction, { backgroundColor: colors.surfaceRaised }]}><Text style={{ color: colors.cyan, fontSize: 9, fontWeight: '900' }}>EDIT</Text></Pressable>
                {plan.plan_status === 'draft' ? <Pressable onPress={() => submitDiet(plan.id)} style={[styles.smallAction, { backgroundColor: colors.surfaceRaised }]}><Text style={{ color: colors.text, fontSize: 9, fontWeight: '900' }}>SUBMIT</Text></Pressable> : null}
                {plan.plan_status === 'approved' ? <Pressable onPress={() => publishDiet(plan.id)} style={[styles.smallAction, { backgroundColor: colors.accent }]}><Text style={{ color: colors.accentText, fontSize: 9, fontWeight: '900' }}>PUBLISH</Text></Pressable> : null}
                {plan.plan_status === 'published' ? <Pressable onPress={() => assignDiet(plan)} style={[styles.smallAction, { backgroundColor: colors.accent }]}><Text style={{ color: colors.accentText, fontSize: 9, fontWeight: '900' }}>ASSIGN</Text></Pressable> : null}
              </View>
            </Card>
          ))}
          {!dietPlans.length ? <Card><Text style={[styles.body, { color: colors.textMuted }]}>No diet plans created yet.</Text></Card> : null}
        </View>
      ) : null}

      {tab === 'training-plans' ? (
        <View style={styles.stack}>
          {trainingPlans.map((plan) => (
            <Card key={plan.id} style={styles.listCard}>
              <Text style={[styles.listTitle, { color: colors.text }]}>{plan.title || 'Training session'}</Text>
              <Text style={[styles.body, { color: colors.textMuted }]}>{plan.plan_category?.replaceAll('_', ' ') || plan.class_type || 'Regular'} · {plan.batch_name || 'Assigned batch'} · v{plan.version || 1}</Text>
              {plan.plan_data?.sessions?.length ? <Text style={[styles.body, { color: colors.cyan }]}>{plan.plan_data.sessions.length} training session(s)</Text> : null}
              <View style={styles.row}>
              <Pressable onPress={() => {
                setEditingTrainingId(plan.id);
                setBatchId(String(plan.batch_id || ''));
                setStudentId(String(plan.student_id || ''));
                setTrainingCategory(plan.plan_category || 'regular');
                setTrainingTitle(plan.title || '');
                setTrainingObjective(plan.objective || '');
                setTrainingStart(plan.start_date ? String(plan.start_date).slice(0, 10) : String(plan.starts_at || '').slice(0, 10));
                setTrainingEnd(plan.end_date ? String(plan.end_date).slice(0, 10) : String(plan.ends_at || '').slice(0, 10));
                setTrainingSessions(plan.plan_data?.sessions?.length ? plan.plan_data.sessions : [{ day: 'Monday', name: '', duration: '', sets: '', repetitions: '', rest: '', rpe: '', instructions: '' }]);
                setTab('training-builder');
              }} style={[styles.smallAction, { backgroundColor: colors.surfaceRaised }]}><Text style={{ color: colors.cyan, fontSize: 9, fontWeight: '900' }}>EDIT</Text></Pressable>
              {plan.plan_status === 'draft' ? <Pressable onPress={() => submitTraining(plan.id)} style={[styles.smallAction, { backgroundColor: colors.surfaceRaised }]}><Text style={{ color: colors.text, fontSize: 9, fontWeight: '900' }}>SUBMIT</Text></Pressable> : null}
              {plan.plan_status === 'approved' ? <Pressable onPress={() => publishTraining(plan.id)} style={[styles.smallAction, { backgroundColor: colors.accent }]}><Text style={{ color: colors.accentText, fontSize: 9, fontWeight: '900' }}>PUBLISH</Text></Pressable> : null}
              {plan.plan_status === 'published' ? <Pressable onPress={() => assignTraining(plan)} style={[styles.smallAction, { backgroundColor: colors.accent }]}><Text style={{ color: colors.accentText, fontSize: 9, fontWeight: '900' }}>ASSIGN</Text></Pressable> : null}
              </View>
            </Card>
          ))}
          {!trainingPlans.length ? <Card><Text style={[styles.body, { color: colors.textMuted }]}>No training plans created yet.</Text></Card> : null}
        </View>
      ) : null}

      {tab === 'libraries' ? (
        <View style={styles.stack}>
          <Card style={styles.summaryCard}>
            <Label>FOOD LIBRARY</Label>
            {foodItems.map((item) => (
              <View key={item.id} style={[styles.libraryRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.listTitle, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.body, { color: colors.textMuted }]}>{item.serving_size || 'Serving size not recorded'} · {item.verification_status || 'unverified'}</Text>
                <Text style={[styles.body, { color: item.nutrition_complete ? colors.successText : colors.warningText }]}>
                  {item.nutrition_complete ? `${item.calories} kcal · P ${item.protein}g · C ${item.carbohydrates}g · F ${item.fat}g` : 'Nutrition incomplete — totals will not be inferred'}
                </Text>
              </View>
            ))}
            {!foodItems.length ? <Text style={[styles.body, { color: colors.textMuted }]}>No verified food records are available yet.</Text> : null}
          </Card>
          <Card style={styles.summaryCard}>
            <Label>EXERCISE LIBRARY</Label>
            {exercises.map((item) => (
              <View key={item.id} style={[styles.libraryRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.listTitle, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.body, { color: colors.textMuted }]}>{[item.sport_name, item.category, item.difficulty].filter(Boolean).join(' · ') || 'General exercise'}</Text>
                <Text style={[styles.body, { color: colors.text }]}>
                  {[item.default_sets ? `${item.default_sets} sets` : '', item.default_repetitions ? `${item.default_repetitions} reps` : '', item.default_duration_minutes ? `${item.default_duration_minutes} min` : '', item.default_rest_seconds ? `${item.default_rest_seconds}s rest` : ''].filter(Boolean).join(' · ') || 'Use item details'}
                </Text>
              </View>
            ))}
            {!exercises.length ? <Text style={[styles.body, { color: colors.textMuted }]}>No exercise records are available yet.</Text> : null}
          </Card>
        </View>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  tab: { minHeight: 44, flexGrow: 1, flexBasis: '30%', borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  loader: { paddingVertical: 16 },
  stack: { gap: 10 },
  summaryCard: { gap: 8 },
  summaryTitle: { fontSize: 15, fontWeight: '800' },
  body: { fontSize: 11, lineHeight: 17 },
  quickActions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  form: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { minHeight: 44, borderWidth: 1, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 8 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 11 },
  multiline: { minHeight: 72, textAlignVertical: 'top', paddingVertical: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  time: { width: 100 },
  meal: { gap: 8, borderWidth: 1, borderRadius: 14, padding: 10 },
  foodRow: { gap: 7, borderTopWidth: 1, paddingTop: 8 },
  quantity: { flex: 1, minWidth: 70 },
  preview: { gap: 7 },
  previewTitle: { fontSize: 14, fontWeight: '800' },
  save: { minHeight: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dayChip: { minHeight: 44, minWidth: 44, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  listCard: { gap: 9 },
  listTitle: { flex: 1, fontSize: 14, fontWeight: '800' },
  smallAction: { minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  libraryRow: { borderTopWidth: 1, paddingTop: 9, gap: 4 },
});
