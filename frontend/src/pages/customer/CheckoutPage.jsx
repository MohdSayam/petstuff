import { useState, useContext, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { CartContext } from '../../context/CartContext'
import { AuthContext } from '../../context/AuthContext'
import API from '../../api/axios'
import toast from 'react-hot-toast'
import { CheckCircle, Loader2 } from 'lucide-react'

function CheckoutPage() {
    const { selectedItems, selectedTotalPrice, clearSelectedItems } = useContext(CartContext);
    const { user } = useContext(AuthContext)
    const navigate = useNavigate()

    const [loading, setLoading] = useState(false)
    const [orderPlaced, setOrderPlaced] = useState(false)
    const [shippingInfo, setShippingInfo] = useState({
        address: '',
        city: '',
        postalCode: '',
        country: ''
    })

    // Price calculations (₹40 shipping for < ₹500, FREE for ≥ ₹500)
    const shippingPrice = Math.round(selectedTotalPrice * 100) >= 50000 ? 0 : 40;
    const finalTotal = selectedTotalPrice + shippingPrice;

    const handleChange = (e) => {
        setShippingInfo({ ...shippingInfo, [e.target.name]: e.target.value })
    }

    useEffect(() => {
        if (selectedItems.length === 0 && !orderPlaced) {
            navigate('/cart')
        }
    }, [selectedItems, navigate, orderPlaced])

    const submitOrder = async (e) => {
        e.preventDefault()

        if (loading) return
        setLoading(true)

        const orderItems = selectedItems.map(item => ({
            quantity: item.quantity,
            product: item._id
        }));

        const orderData = {
            shippingInfo,
            orderItems,
            totalPrice: finalTotal
        };

        try {
            const res = await API.post('orders/create', orderData)

            if (res.data.success) {
                setOrderPlaced(true)
                toast.success(res.data.orders?.length > 1 ? "Demo orders placed by store" : "Demo order placed")
                clearSelectedItems()
                navigate('/customer/orders')
            }

        } catch (error) {
            console.error("Order error:", error)
            const msg = error.response?.data?.message || "Order failed, try again!"
            toast.error(msg)
        } finally {
            setLoading(false)
        }
    }

    if (selectedItems.length === 0 && !orderPlaced) {
        return null
    }

    return (
        <div className='max-w-7xl mx-auto px-4 py-10 md:py-16'>
            <h1 className="text-3xl font-black uppercase tracking-tighter italic text-slate-900 mb-8">
                Demo Checkout
            </h1>

            <div className='flex flex-col lg:flex-row gap-12'>

                {/* Left: Forms */}
                <div className='flex-1'>
                    <form id="checkout-form" onSubmit={submitOrder} className="space-y-8">

                        {/* Step 1: Identity */}
                        <div className="bg-white p-6 rounded-4xl border border-slate-100 shadow-sm">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-slate-900 text-white rounded-full flex items-center justify-center font-bold">1</div>
                                <h3 className="text-lg font-bold text-slate-900 uppercase tracking-wide">Contact Info</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="p-4 bg-slate-50 rounded-2xl">
                                    <span className="text-xs font-bold text-slate-400 uppercase">Name</span>
                                    <p className="font-bold text-slate-900">{user?.name}</p>
                                </div>
                                <div className="p-4 bg-slate-50 rounded-2xl">
                                    <span className="text-xs font-bold text-slate-400 uppercase">Email</span>
                                    <p className="font-bold text-slate-900">{user?.email}</p>
                                </div>
                            </div>
                        </div>

                        {/* Step 2: Shipping Address */}
                        <div className="bg-white p-6 rounded-4xl border border-slate-100 shadow-sm">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-slate-900 text-white rounded-full flex items-center justify-center font-bold">2</div>
                                <h3 className="text-lg font-bold text-slate-900 uppercase tracking-wide">Shipping Address</h3>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2 pl-2">Address</label>
                                    <input
                                        type="text"
                                        name="address"
                                        required
                                        value={shippingInfo.address}
                                        onChange={handleChange}
                                        placeholder="123 Pet Street"
                                        className="w-full bg-slate-50 border-2 border-transparent focus:border-brand-primary/20 rounded-2xl p-4 font-bold outline-none transition-all"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-2 pl-2">City</label>
                                        <input
                                            type="text"
                                            name="city"
                                            required
                                            value={shippingInfo.city}
                                            onChange={handleChange}
                                            placeholder="Mumbai"
                                            className="w-full bg-slate-50 border-2 border-transparent focus:border-brand-primary/20 rounded-2xl p-4 font-bold outline-none transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-2 pl-2">Postal Code</label>
                                        <input
                                            type="text"
                                            name="postalCode"
                                            required
                                            value={shippingInfo.postalCode}
                                            onChange={handleChange}
                                            placeholder="10001"
                                            className="w-full bg-slate-50 border-2 border-transparent focus:border-brand-primary/20 rounded-2xl p-4 font-bold outline-none transition-all"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2 pl-2">Country</label>
                                    <input
                                        type="text"
                                        name="country"
                                        required
                                        value={shippingInfo.country}
                                        onChange={handleChange}
                                        placeholder="India"
                                        className="w-full bg-slate-50 border-2 border-transparent focus:border-brand-primary/20 rounded-2xl p-4 font-bold outline-none transition-all"
                                    />
                                </div>
                            </div>
                        </div>

                        <section className="bg-white p-6 rounded-4xl border border-slate-100">
                            <h3 className="font-bold text-slate-900">Demo order</h3>
                            <p className="mt-2 text-sm text-slate-600">
                                Use a sample address. No payment or delivery takes place.
                                Each store receives a separate order. Shipping is calculated once for the cart.
                            </p>
                        </section>
                    </form>
                </div>

                {/* RIGHT: Order Summary */}
                <div className="w-full lg:w-100">
                    <div className="bg-slate-900 text-white p-8 rounded-[40px] sticky top-[136px] shadow-2xl shadow-slate-900/20">
                        <h2 className="text-xl font-black uppercase tracking-widest mb-8">Order Summary</h2>

                        <div className="space-y-4 mb-8">
                            {selectedItems.map((item) => (
                                <div key={item._id} className="flex justify-between items-center text-sm">
                                    <span className="text-slate-400 font-bold">{item.quantity}x {item.productName}</span>
                                    <span className="font-bold">₹{(item.salePrice * item.quantity).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>

                        <div className="h-px bg-slate-800 my-6" />

                        <div className="space-y-3 mb-8">
                            <div className="flex justify-between text-sm font-bold text-slate-400">
                                <span>Subtotal ({selectedItems.length} items)</span>
                                <span>₹{selectedTotalPrice.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-sm font-bold text-slate-400">
                                <span>Shipping</span>
                                {shippingPrice === 0 ? (
                                    <span className="text-green-400">FREE</span>
                                ) : (
                                    <span>₹{shippingPrice}</span>
                                )}
                            </div>
                            <div className="flex justify-between text-lg font-black text-white mt-4">
                                <span>Total</span>
                                <span>₹{finalTotal.toFixed(2)}</span>
                            </div>
                        </div>

                        <button
                            type="submit"
                            form="checkout-form"
                            disabled={loading}
                            className="w-full py-4 bg-brand-primary text-white font-bold rounded-2xl flex items-center justify-center gap-2 hover:bg-orange-600 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {loading ? <Loader2 className="animate-spin" size={20} /> : <CheckCircle size={20} />}
                            {loading ? "Placing order…" : "Place demo order"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CheckoutPage;
