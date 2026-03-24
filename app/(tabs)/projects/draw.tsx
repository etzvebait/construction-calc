import { useLocalSearchParams } from 'expo-router';
import SketchCanvas from '../../../components/SketchCanvas';

export default function DrawScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SketchCanvas title="Sketch" projectId={id} showBack />;
}
