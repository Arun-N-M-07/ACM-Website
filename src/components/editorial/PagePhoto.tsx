/** A photograph on a page: until it comes, its place shows it in sixteen pixels. (Server only, to keep those out of the page's script.) */
import tiny from '@/content/generated/photos-tiny.json';
import { Photo, photoKey, type PhotoProps } from './Photo';

export const PagePhoto = (props: Omit<PhotoProps, 'tiny'>) => <Photo {...props} tiny={(tiny as Record<string, string>)[photoKey(props.src)]} />;
