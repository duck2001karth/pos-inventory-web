import {redirect} from 'next/navigation';import {requireUser,canRegisterDevice} from '@/lib/auth';import RegisterPosForm from '@/components/inventory/register-pos-form';
export default async function RegistrarPage(){const user=await requireUser();if(!canRegisterDevice(user.role))redirect('/inventario');return <RegisterPosForm/>;}
